"""
Converts the extracted PyTorch zip directory (best.pt/) back to a proper .pt zip file (best_model.pt).
Run this once: python convert_model.py
"""
import zipfile
import os
from pathlib import Path

src_dir = Path("best.pt") / "best"   # The extracted zip root
out_file = Path("best_model.pt")

print(f"Packing {src_dir} -> {out_file}")

with zipfile.ZipFile(out_file, "w", compression=zipfile.ZIP_STORED) as zf:
    for root, dirs, files in os.walk(src_dir):
        # Sort to ensure deterministic order
        dirs.sort()
        for fname in sorted(files):
            abs_path = Path(root) / fname
            # Archive path must be relative to src_dir's parent ("best/...")
            arc_name = abs_path.relative_to(src_dir.parent).as_posix()
            zf.write(abs_path, arc_name)
            print(f"  Added: {arc_name}")

print(f"\nDone! Written to {out_file}")
