# 🦟 Automated Malaria Parasite Detection System

## 📌 Project Overview
Malaria is a life-threatening infectious disease affecting millions worldwide, especially in developing countries. Early and accurate diagnosis is critical to reducing mortality.

This project presents an **Automated Malaria Parasite Detection System** using **YOLOv8 (Deep Learning)** integrated into a web application to provide fast, accurate, and accessible diagnosis.

---

## 🚀 Features
- Detects malaria parasites from blood smear images  
- Uses YOLOv8 object detection model  
- Identifies infected cells using bounding boxes  
- Classifies parasite stages (Ring, Trophozoite, Schizont, Gametocyte)  
- Differentiates healthy vs infected cells  
- Counts infected and healthy cells  
- Generates automated diagnosis (Infected / Uninfected)  

---

## 🛠️ Tech Stack
- Python  
- Flask  
- YOLOv8  
- OpenCV  
- NumPy  
- Pandas  
- PyTorch  
- HTML, CSS, JavaScript  

---

## 🧠 Methodology
1. Image Acquisition – Upload blood smear images  
2. Preprocessing – Resize, normalize, enhance  
3. Dataset Preparation – Annotation, splitting, augmentation  
4. Model Training – YOLOv8 trained on dataset  
5. Detection – Bounding boxes generated  
6. Classification – Healthy vs infected cells  
7. Post-processing – Cell counting & diagnosis  
8. Visualization – Output with labels  

---

## 📊 Results
| Metric     | YOLOv8 |
|------------|--------|
| Precision  | 86.2%  |
| Recall     | 87.5%  |
| F1-score   | 86.8%  |
| mAP@0.5    | 92.3%  |

---

## 📂 Project Structure
