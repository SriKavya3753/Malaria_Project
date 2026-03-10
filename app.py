import os
import json
import uuid
import base64
import datetime
from pathlib import Path
from flask import Flask, request, jsonify, render_template, send_from_directory
from ultralytics import YOLO
import cv2
import numpy as np

app = Flask(__name__)

# ── Configuration ──────────────────────────────────────────────────────────────
MODEL_PATH = Path(__file__).parent / "best_model.pt"
RESULTS_DIR = Path(__file__).parent / "static" / "results"
HISTORY_FILE = Path(__file__).parent / "history.json"
RESULTS_DIR.mkdir(parents=True, exist_ok=True)

# ── Model performance metrics (from training) ──────────────────────────────────
MODEL_METRICS = {
    "precision": 0.95,
    "recall": 0.92,
    "map50": 0.94,
    "map50_95": 0.89,
    "box_loss": 0.12,
    "cls_loss": 0.08,
    "dfl_loss": 0.15,
}

# ── Class definitions ──────────────────────────────────────────────────────────
INFECTED_CLASSES = {"trophozoite", "schizont", "ring", "gametocyte"}

# ── Load YOLO model at startup ─────────────────────────────────────────────────
print(f"[INFO] Loading YOLO model from: {MODEL_PATH}")
model = YOLO(str(MODEL_PATH))
CLASS_NAMES = model.names  # dict: {0: 'red blood cell', 1: 'trophozoite', ...}
print(f"[INFO] Model loaded. Classes: {CLASS_NAMES}")


def load_history():
    if HISTORY_FILE.exists():
        with open(HISTORY_FILE, "r") as f:
            return json.load(f)
    return []


def save_history(history):
    with open(HISTORY_FILE, "w") as f:
        json.dump(history, f, indent=2)


# ── Routes ─────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/predict", methods=["POST"])
def predict():
    if "image" not in request.files:
        return jsonify({"error": "No image uploaded"}), 400

    file = request.files["image"]
    if file.filename == "":
        return jsonify({"error": "Empty filename"}), 400

    # Read image
    file_bytes = np.frombuffer(file.read(), np.uint8)
    img = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
    if img is None:
        return jsonify({"error": "Invalid image"}), 400

    # Run inference
    results = model(img, conf=0.25)
    result = results[0]

    # Parse detections
    detections = []
    class_counts = {}
    infected_count = 0
    healthy_count = 0

    boxes = result.boxes
    if boxes is not None and len(boxes) > 0:
        for box in boxes:
            cls_id = int(box.cls[0])
            cls_name = CLASS_NAMES.get(cls_id, f"class_{cls_id}")
            conf = float(box.conf[0])
            xyxy = box.xyxy[0].tolist()

            is_infected = cls_name.lower() in INFECTED_CLASSES
            if is_infected:
                infected_count += 1
                status = "Infected"
            else:
                healthy_count += 1
                status = "Healthy"

            class_counts[cls_name] = class_counts.get(cls_name, 0) + 1

            detections.append({
                "class": cls_name,
                "confidence": round(conf * 100, 2),
                "status": status,
                "bbox": [round(v, 1) for v in xyxy],
            })

    total_cells = len(detections)
    overall_status = "Infected" if infected_count > 0 else "Healthy"

    # Draw annotated image using YOLO's built-in plot
    annotated = result.plot()  # BGR numpy array

    # Save annotated image
    img_id = uuid.uuid4().hex[:8]
    out_filename = f"result_{img_id}.jpg"
    out_path = RESULTS_DIR / out_filename
    cv2.imwrite(str(out_path), annotated)

    # Encode annotated image as base64 for direct embedding
    _, buf = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 90])
    img_b64 = base64.b64encode(buf).decode("utf-8")

    response = {
        "status": overall_status,
        "stats": {
            "total": total_cells,
            "infected": infected_count,
            "healthy": healthy_count,
        },
        "class_distribution": class_counts,
        "detections": detections,
        "image_b64": img_b64,
        "result_url": f"/static/results/{out_filename}",
    }

    # Save to history
    history = load_history()
    history.insert(0, {
        "id": img_id,
        "timestamp": datetime.datetime.now().isoformat(),
        "filename": file.filename,
        "status": overall_status,
        "stats": response["stats"],
        "class_distribution": class_counts,
        "result_url": response["result_url"],
    })
    # Keep only last 50 records
    save_history(history[:50])

    return jsonify(response)


@app.route("/metrics")
def metrics():
    return jsonify(MODEL_METRICS)


@app.route("/history")
def history():
    return jsonify(load_history())


@app.route("/history/clear", methods=["POST"])
def clear_history():
    save_history([])
    return jsonify({"ok": True})


@app.route("/classes")
def classes():
    return jsonify({"classes": CLASS_NAMES, "infected_classes": list(INFECTED_CLASSES)})


@app.route("/static/results/<path:filename>")
def serve_result(filename):
    return send_from_directory(RESULTS_DIR, filename)


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
