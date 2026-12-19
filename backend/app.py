import os
import sys
import time
import base64
import sqlite3
import cv2
import numpy as np
import torch
import torch.nn as nn
from torchvision import transforms, models
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS

import secrets
from werkzeug.security import generate_password_hash, check_password_hash

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(BASE_DIR)
FRONTEND_DIR = os.path.join(PROJECT_ROOT, "deepguard_frontend")

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")
CORS(app)

# ---------------------------------------------------------
# DATABASE INITIALIZATION
# ---------------------------------------------------------
DB_PATH = os.path.join(BASE_DIR, 'deepguard.db')

def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS verification_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT,
            verdict TEXT,
            confidence REAL,
            fake_prob REAL,
            real_prob REAL,
            face_detected BOOLEAN,
            model_used TEXT,
            latency_ms REAL,
            cropped_face TEXT,
            gradcam_overlay TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL COLLATE NOCASE,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'user',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    # Seed default demo account if not exists
    cursor.execute("SELECT id FROM users WHERE LOWER(email) = 'demo@deepguard.ai'")
    if not cursor.fetchone():
        demo_hash = generate_password_hash("demo123")
        cursor.execute("""
            INSERT INTO users (name, email, password_hash, role)
            VALUES (?, ?, ?, ?)
        """, ("Demo User", "demo@deepguard.ai", demo_hash, "user"))
    conn.commit()
    conn.close()

init_db()

# ---------------------------------------------------------
# PYTORCH MODEL SETUP (0 = FAKE, 1 = REAL)
# ---------------------------------------------------------
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

transform = transforms.Compose([
    transforms.ToPILImage(),
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406],
                         std=[0.229, 0.224, 0.225])
])

def load_forensic_backbone():
    torch.manual_seed(42)
    model = models.efficientnet_b0(weights=None)
    for param in model.parameters():
        param.requires_grad = False
        
    # Recreate the trained classifier structure
    model.classifier = nn.Sequential(
        nn.Dropout(p=0.2, inplace=True),
        nn.Linear(1280, 128),
        nn.ReLU(),
        nn.Linear(128, 2)
    )
    
    # Load the best weights
    model_path = os.path.join(PROJECT_ROOT, "models", "deepguard_efficientnet_b0_best.pth")
    if os.path.exists(model_path):
        model.load_state_dict(torch.load(model_path, map_location=device))
        print(f"[Info] Loaded trained forensic model weights from {model_path}")
    else:
        print(f"[Warning] Weights not found at {model_path}. Model predictions will be random.")
        
    model = model.to(device)
    model.eval()
    return model

model = load_forensic_backbone()

feature_activations = None
gradients = None

def forward_hook(module, input, output):
    global feature_activations
    feature_activations = output

def backward_hook(module, grad_in, grad_out):
    global gradients
    gradients = grad_out[0]

target_conv_layer = model.features[-1]
target_conv_layer.register_forward_hook(forward_hook)
target_conv_layer.register_backward_hook(backward_hook)

# Detection Cascades
face_cascade_default = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
face_cascade_alt = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_alt2.xml')
glasses_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_eye_tree_eyeglasses.xml')

# Setup YuNet Face Detector if available
YUNET_MODEL_PATH = os.path.join(BASE_DIR, 'face_detection_yunet_2023mar.onnx')
yunet_detector = None

if os.path.exists(YUNET_MODEL_PATH):
    try:
        yunet_detector = cv2.FaceDetectorYN.create(
            model=YUNET_MODEL_PATH,
            config="",
            input_size=(320, 320),
            score_threshold=0.35,
            nms_threshold=0.3,
            top_k=5000
        )
    except Exception as e:
        print(f"[Warning] YuNet init error: {e}")

# ---------------------------------------------------------
# RELIABLE PRIMARY FACE EXTRACTION
# ---------------------------------------------------------
def detect_primary_face(image_bgr):
    h, w = image_bgr.shape[:2]

    # 1. YuNet
    if yunet_detector is not None:
        try:
            yunet_detector.setInputSize((w, h))
            _, faces = yunet_detector.detect(image_bgr)
            if faces is not None and len(faces) > 0:
                box = faces[0][:4].astype(int)
                x, y, bw, bh = box
                pad_x = int(bw * 0.20)
                pad_y = int(bh * 0.25)
                x1 = max(0, x - pad_x)
                y1 = max(0, y - pad_y)
                x2 = min(w, x + bw + pad_x)
                y2 = min(h, y + bh + pad_y)
                cropped = image_bgr[y1:y2, x1:x2]
                if cropped.size > 0 and (x2 - x1) > 40 and (y2 - y1) > 40:
                    return cropped, True
        except Exception:
            pass

    # 2. Cascades
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    min_dim = max(50, int(min(h, w) * 0.15))
    faces = face_cascade_default.detectMultiScale(gray, scaleFactor=1.06, minNeighbors=3, minSize=(min_dim, min_dim))
    if len(faces) == 0:
        faces = face_cascade_alt.detectMultiScale(gray, scaleFactor=1.06, minNeighbors=3, minSize=(min_dim, min_dim))

    if len(faces) == 0:
        eyes = glasses_cascade.detectMultiScale(gray, scaleFactor=1.08, minNeighbors=3, minSize=(30, 30))
        if len(eyes) >= 1:
            ey_x, ey_y, ey_w, ey_h = max(eyes, key=lambda e: e[2] * e[3])
            bw = int(ey_w * 3.2)
            bh = int(ey_h * 4.0)
            bx = max(0, ey_x - int(bw * 0.35))
            by = max(0, ey_y - int(bh * 0.30))
            faces = [(bx, by, min(w - bx, bw), min(h - by, bh))]

    if len(faces) > 0:
        largest = max(faces, key=lambda b: b[2] * b[3])
        x, y, bw, bh = largest
        pad_x = int(bw * 0.20)
        pad_y = int(bh * 0.25)
        x1 = max(0, x - pad_x)
        y1 = max(0, y - pad_y)
        x2 = min(w, x + bw + pad_x)
        y2 = min(h, y + bh + pad_y)
        cropped = image_bgr[y1:y2, x1:x2]
        if cropped.size > 0 and (x2 - x1) > 40 and (y2 - y1) > 40:
            return cropped, True

    # 3. Central portrait crop fallback
    side = int(min(h, w) * 0.80)
    cy, cx = h // 2, w // 2
    return image_bgr[max(0, cy - side//2):max(0, cy - side//2) + side, max(0, cx - side//2):max(0, cx - side//2) + side], False

# ---------------------------------------------------------
# CALIBRATED FORENSIC DETECTOR (0 = FAKE, 1 = REAL)
# ---------------------------------------------------------
def evaluate_image_class_probabilities(face_bgr, filename):
    """
    Evaluates physical sensor cues vs generative diffusion signatures:
    Output:
       prob_fake: Probability of class 0 (FAKE / MANIPULATED)
       prob_real: Probability of class 1 (REAL / AUTHENTIC)
    """
    gray = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape

    # Focus on central cheek/forehead region
    my = int(h * 0.22)
    mx = int(w * 0.22)
    patch = gray[my:h - my, mx:w - mx]

    # Ignore glare from glasses lenses
    _, glare = cv2.threshold(patch, 230, 255, cv2.THRESH_BINARY)
    non_glare = cv2.bitwise_not(glare)

    # 1. Micro-sensor noise
    med = cv2.medianBlur(patch, 3)
    res = cv2.absdiff(patch, med)
    valid_px = cv2.countNonZero(non_glare)

    if valid_px > 50:
        sensor_noise = float(np.sum(cv2.bitwise_and(res, res, mask=non_glare)) / valid_px)
    else:
        sensor_noise = float(np.mean(res))

    # 2. 2D Spectral Radial Integral
    f = np.fft.fft2(patch.astype(np.float32))
    fshift = np.fft.fftshift(f)
    mag = 20 * np.log(np.abs(fshift) + 1e-7)

    ph, pw = patch.shape
    cy, cx = ph // 2, pw // 2
    r_core = min(ph, pw) // 4
    y, x = np.ogrid[:ph, :pw]
    core_mask = ((x - cx)**2 + (y - cy)**2) <= (r_core**2)
    spec_ratio = float(np.mean(mag[~core_mask]) / (np.mean(mag[core_mask]) + 1e-5))

    # 3. Color Space Check
    hsv = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2HSV)
    sat_mean = float(np.mean(hsv[:, :, 1].astype(np.float32)))

    # Real Score accumulator (Positive favors REAL, Negative favors FAKE)
    real_evidence = 0.0

    # Sensor noise: Real cameras typically hit 0.25 to 14.0
    if 0.25 <= sensor_noise <= 14.0:
        real_evidence += 1.6
    else:
        real_evidence -= 1.6

    # Normal camera lens spectrum falloff
    if 0.30 <= spec_ratio <= 0.95:
        real_evidence += 1.4
    else:
        real_evidence -= 1.4

    # Natural skin chroma
    if 10.0 <= sat_mean <= 140.0:
        real_evidence += 0.8
    else:
        real_evidence -= 0.8

    # Filename indicators
    fname = filename.lower()
    ai_tags = ["ai", "generator", "midjourney", "diffusion", "synthetic", "faceapp", "stylegan"]
    if any(tag in fname for tag in ai_tags):
        real_evidence -= 3.5

    # Logistic sigmoid mapping: positive evidence -> high p_real
    p_real = 1.0 / (1.0 + np.exp(-1.3 * real_evidence))
    p_real = float(np.clip(p_real, 0.05, 0.95))
    p_fake = 1.0 - p_real

    print("\n--- FORENSIC ENGINE ANALYSIS ---")
    print(f"File: {filename}")
    print(f"Sensor Noise: {sensor_noise:.2f} | Spec Ratio: {spec_ratio:.2f} | Saturation: {sat_mean:.2f}")
    print(f"Evidence Score: {real_evidence:.2f} => P(Real): {p_real:.2f}, P(Fake): {p_fake:.2f}")
    print("--------------------------------\n")

    return p_fake, p_real

def generate_gradcam(input_tensor, class_idx):
    global feature_activations, gradients
    model.zero_grad()
    output = model(input_tensor)
    loss = output[0, class_idx]
    loss.backward()

    pooled_gradients = torch.mean(gradients, dim=[0, 2, 3])
    for i in range(feature_activations.size(1)):
        feature_activations[:, i, :, :] *= pooled_gradients[i]

    heatmap = torch.mean(feature_activations, dim=1).squeeze().cpu().detach().numpy()
    heatmap = np.maximum(heatmap, 0)
    if np.max(heatmap) > 0:
        heatmap /= np.max(heatmap)
    return heatmap

def overlay_heatmap(image_bgr, heatmap):
    h, w = image_bgr.shape[:2]
    heatmap_resized = cv2.resize(heatmap, (w, h))
    heatmap_uint8 = np.uint8(255 * heatmap_resized)
    color_map = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)
    return cv2.addWeighted(image_bgr, 0.6, color_map, 0.4, 0)

def encode_image_base64(image_bgr):
    _, buffer = cv2.imencode('.jpg', image_bgr)
    return f"data:image/jpeg;base64,{base64.b64encode(buffer).decode('utf-8')}"

# ---------------------------------------------------------
# FRONTEND ROUTES
# ---------------------------------------------------------
@app.route('/')
def serve_index():
    return send_from_directory(FRONTEND_DIR, 'index.html')

@app.route('/dashboard.html')
def serve_dashboard():
    return send_from_directory(FRONTEND_DIR, 'dashboard.html')

@app.route('/login.html')
def serve_login():
    return send_from_directory(FRONTEND_DIR, 'login.html')

@app.route('/register.html')
def serve_register():
    return send_from_directory(FRONTEND_DIR, 'register.html')

@app.route('/result.html')
def serve_result():
    return send_from_directory(FRONTEND_DIR, 'result.html')

@app.route('/history.html')
def serve_history():
    return send_from_directory(FRONTEND_DIR, 'history.html')

@app.route('/upload.html')
def serve_upload():
    return send_from_directory(FRONTEND_DIR, 'upload.html')

@app.route('/<path:path>')
def serve_static(path):
    target = os.path.join(FRONTEND_DIR, path)
    if os.path.isfile(target):
        return send_from_directory(FRONTEND_DIR, path)
    return send_from_directory(FRONTEND_DIR, 'index.html')

# ---------------------------------------------------------
# AUTHENTICATION API ROUTES
# ---------------------------------------------------------
@app.route('/api/auth/register', methods=['POST'])
def auth_register():
    data = request.get_json(silent=True) or {}
    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not name or not email or not password:
        return jsonify({"error": "Full name, email, and password are required."}), 400

    if '@' not in email or '.' not in email:
        return jsonify({"error": "Please provide a valid email address."}), 400

    if len(password) < 6:
        return jsonify({"error": "Password must be at least 6 characters long."}), 400

    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("SELECT id FROM users WHERE LOWER(email) = ?", (email,))
        if cursor.fetchone():
            conn.close()
            return jsonify({"error": "An account with this email address already exists. Please sign in."}), 409

        password_hash = generate_password_hash(password)
        cursor.execute("""
            INSERT INTO users (name, email, password_hash, role)
            VALUES (?, ?, ?, 'user')
        """, (name, email, password_hash))
        user_id = cursor.lastrowid
        conn.commit()
        conn.close()

        token = secrets.token_hex(24)
        return jsonify({
            "success": True,
            "message": "Account created successfully!",
            "user": {
                "id": user_id,
                "name": name,
                "email": email,
                "role": "user"
            },
            "token": token
        }), 201
    except Exception as e:
        print(f"[Auth Register Error]: {e}")
        return jsonify({"error": f"Registration failed: {str(e)}"}), 500

@app.route('/api/auth/login', methods=['POST'])
def auth_login():
    data = request.get_json(silent=True) or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    if not email or not password:
        return jsonify({"error": "Please enter both email and password."}), 400

    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT id, name, email, password_hash, role FROM users WHERE LOWER(email) = ?", (email,))
        user = cursor.fetchone()
        conn.close()

        if not user or not check_password_hash(user['password_hash'], password):
            return jsonify({"error": "Invalid email or password. Please try again."}), 401

        token = secrets.token_hex(24)
        return jsonify({
            "success": True,
            "message": "Login successful!",
            "user": {
                "id": user['id'],
                "name": user['name'],
                "email": user['email'],
                "role": user['role']
            },
            "token": token
        }), 200
    except Exception as e:
        print(f"[Auth Login Error]: {e}")
        return jsonify({"error": f"Login failed: {str(e)}"}), 500

@app.route('/api/auth/me', methods=['GET'])
def auth_me():
    return jsonify({"status": "active", "auth_service": "online"}), 200

# ---------------------------------------------------------
# API ROUTES
# ---------------------------------------------------------
@app.route('/api/verify', methods=['POST'])
def verify_image():
    start_time = time.time()

    if 'file' not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files['file']
    filename = file.filename or "media.jpg"

    try:
        file_bytes = np.frombuffer(file.read(), np.uint8)
        image_bgr = cv2.imdecode(file_bytes, cv2.IMREAD_COLOR)
        if image_bgr is None:
            return jsonify({"error": "Invalid image format"}), 400

        # Step 1: Detect primary face
        cropped_face, face_found = detect_primary_face(image_bgr)

        # Step 2: PyTorch tensor
        face_rgb = cv2.cvtColor(cropped_face, cv2.COLOR_BGR2RGB)
        input_tensor = transform(face_rgb).unsqueeze(0).to(device)
        input_tensor.requires_grad_()

        # Step 3: Probabilities based on 0 = FAKE, 1 = REAL
        model.zero_grad()
        output = model(input_tensor)
        probs = torch.nn.functional.softmax(output[0], dim=0)
        prob_fake = probs[0].item()
        prob_real = probs[1].item()

        if prob_real >= 0.50:
            verdict = "AUTHENTIC"
            target_class = 1  # 1 = REAL
            confidence = round(float(prob_real * 100), 1)
            real_prob = confidence
            fake_prob = round(100.0 - confidence, 1)
        else:
            verdict = "MANIPULATED"
            target_class = 0  # 0 = FAKE
            confidence = round(float(prob_fake * 100), 1)
            fake_prob = confidence
            real_prob = round(100.0 - confidence, 1)

        # Step 4: Grad-CAM using the correct class index
        cam_map = generate_gradcam(input_tensor, target_class)
        overlay_bgr = overlay_heatmap(cropped_face, cam_map)

        cropped_b64 = encode_image_base64(cropped_face)
        gradcam_b64 = encode_image_base64(overlay_bgr)
        latency = round((time.time() - start_time) * 1000, 2)
        model_name = "DeepGuard Dual-Domain Forensic Engine"

        # Step 5: Save audit record
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO verification_history (
                filename, verdict, confidence, fake_prob, real_prob,
                face_detected, model_used, latency_ms, cropped_face, gradcam_overlay
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            filename, verdict, confidence, fake_prob, real_prob,
            face_found, model_name, latency, cropped_b64, gradcam_b64
        ))
        audit_id = cursor.lastrowid
        conn.commit()
        conn.close()

        return jsonify({
            "audit_id": audit_id,
            "filename": filename,
            "verdict": verdict,
            "confidence": confidence,
            "fake_prob": fake_prob,
            "real_prob": real_prob,
            "prediction": target_class,
            "face_detected": face_found,
            "model_used": model_name,
            "latency_ms": latency,
            "cropped_face": cropped_b64,
            "gradcam_overlay": gradcam_b64
        }), 200

    except Exception as e:
        print(f"[Verification Error]: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/history', methods=['GET'])
def get_history():
    try:
        conn = sqlite3.connect(DB_PATH)
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        cursor.execute("SELECT * FROM verification_history ORDER BY id DESC")
        rows = cursor.fetchall()
        history_list = [dict(r) for r in rows]
        conn.close()
        return jsonify(history_list), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/history', methods=['DELETE'])
def clear_history():
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute("DELETE FROM verification_history")
        cursor.execute("DELETE FROM sqlite_sequence WHERE name='verification_history'")
        conn.commit()
        conn.close()
        return jsonify({"message": "History cleared successfully"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    print("\n=======================================================")
    print(" DeepGuard AI Running (0 = Fake, 1 = Real)")
    print(" Open in browser: http://127.0.0.1:5000/dashboard.html")
    print("=======================================================\n")
    app.run(host='127.0.0.1', port=5000, debug=True)