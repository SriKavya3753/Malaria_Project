🦟 Automated Malaria Parasite Detection System
📌 Project Overview

Malaria is a life-threatening infectious disease affecting millions worldwide, especially in developing countries. Early and accurate diagnosis is critical to reducing mortality.

This project presents an Automated Malaria Parasite Detection System using Deep Learning (YOLOv8) integrated into a web application to provide fast, accurate, and accessible diagnosis.

📄 Based on your research poster

🚀 Key Features
🔍 Detects malaria parasites from blood smear images
🧠 Uses YOLOv8 object detection model
📦 Identifies and localizes infected cells (bounding boxes)
🧬 Classifies parasite stages:
Ring
Trophozoite
Schizont
Gametocyte
⚖️ Differentiates:
Healthy vs Infected cells
🔢 Counts infected & healthy cells automatically
📊 Generates final diagnosis:
✅ Infected
❌ Uninfected
🛠️ Tech Stack
Language: Python
Framework: Flask
Model: YOLOv8 (Object Detection)
Libraries:
OpenCV
NumPy
Pandas
PyTorch
Frontend: HTML, CSS, JavaScript
🧠 Methodology
🔄 Workflow
Image Acquisition
Upload blood smear images via web interface
Preprocessing
Resize images (640×640)
Normalize and enhance
Dataset Preparation
Annotation conversion
Data splitting & augmentation
Model Training
YOLOv8 trained on labeled dataset
Detection
Bounding boxes generated for detected cells
Classification
Cells classified as healthy/infected
Post-processing
Cell counting
Diagnosis generation
Visualization
Output displayed with labels and boxes
📊 Results

The model demonstrates strong performance:

Metric	YOLOv8
Precision	86.2%
Recall	87.5%
F1-score	86.8%
mAP@0.5	92.3%
📂 Project Structure
Malaria_Project/
│── static/                # CSS, JS files
│── templates/             # HTML UI
│── app.py                 # Flask app
│── best_model.pt          # Trained YOLOv8 model
│── convert_model.py       # Model conversion script
│── history.json           # Training history
│── requirements.txt       # Dependencies
│── .gitignore
⚙️ Installation & Setup
1️⃣ Clone Repository
git clone https://github.com/SriKavya3753/Malaria_Project.git
cd Malaria_Project
2️⃣ Create Virtual Environment
python -m venv venv
venv\Scripts\activate   # Windows
3️⃣ Install Requirements
pip install -r requirements.txt
4️⃣ Run Application
python app.py
5️⃣ Open in Browser
http://127.0.0.1:5000/
🎯 Use Cases
🏥 Hospitals & diagnostic labs
🌍 Rural healthcare (low-resource settings)
📱 Mobile health applications (future scope)
🔮 Future Scope
📱 Real-time mobile detection
📊 Training on larger datasets
🧬 Multi-disease detection
📷 Live camera integration
