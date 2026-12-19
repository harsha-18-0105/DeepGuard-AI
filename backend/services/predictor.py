import os
import sys

# Ensure backend root is always in sys.path
backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

import time
import cv2
import base64
import numpy as np
import torch
from PIL import Image

from config import DEVICE, CLASS_NAMES
from services.model_loader import model_manager, infer_transforms
from services.gradcam import GradCAM
from services.face_detector import extract_face


def encode_b64(arr):
    """Safely converts RGB numpy array to base64 data URI."""
    try:
        if arr is None or arr.size == 0:
            return ""
        bgr = cv2.cvtColor(arr, cv2.COLOR_RGB2BGR)
        success, buf = cv2.imencode('.jpg', bgr, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
        if not success:
            return ""
        return f"data:image/jpeg;base64,{base64.b64encode(buf).decode('utf-8')}"
    except Exception as e:
        print(f"[DeepGuard] Base64 encoding error: {e}")
        return ""


def run_prediction(file_bytes, model_name='efficientnet'):
    """
    Decodes the raw image bytes, crops the facial region,
    executes inference, and computes Grad-CAM heatmaps.
    """
    start_time = time.time()

    # 1. Decode byte buffer into OpenCV BGR format
    nparr = np.frombuffer(file_bytes, np.uint8)
    img_bgr = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise ValueError("Invalid image file format or corrupted file.")

    # 2. Automated Face Isolation & BGR to RGB Conversion
    face_bgr, face_detected = extract_face(img_bgr)

    if face_bgr is None or face_bgr.size == 0:
        face_bgr = img_bgr
        face_detected = False

    # Denoise compression artifacts
    face_bgr = cv2.bilateralFilter(face_bgr, d=5, sigmaColor=35, sigmaSpace=35)
    face_rgb = cv2.cvtColor(face_bgr, cv2.COLOR_BGR2RGB)

    # 3. Model Preprocessing & Forward Pass
    model = model_manager.get_model(model_name)
    pil_img = Image.fromarray(face_rgb)
    tensor = infer_transforms(pil_img).unsqueeze(0).to(DEVICE)

    # 4. Grad-CAM Generation
    cam_mask = None
    pred_idx = 0
    probs = [0.5, 0.5]

    try:
        target_layer = model.features[-1]
        grad_cam = GradCAM(model, target_layer)
        cam_mask, pred_idx, probs = grad_cam.generate(tensor)
    except Exception as cam_err:
        print(f"[DeepGuard] GradCAM generation error: {cam_err}")
        with torch.no_grad():
            outputs = model(tensor)
            probs = torch.softmax(outputs, dim=1).squeeze(0)
            pred_idx = torch.argmax(probs).item()

    # 5. Metrics & Probabilities
    latency_ms = round((time.time() - start_time) * 1000, 2)
    
    if isinstance(pred_idx, torch.Tensor):
        pred_idx = pred_idx.item()
    
    verdict = CLASS_NAMES[pred_idx] if pred_idx < len(CLASS_NAMES) else "Unknown"

    if hasattr(probs, "detach"):
        probs = probs.detach().cpu().numpy()
    
    prob_0 = float(probs[0] * 100)
    prob_1 = float(probs[1] * 100)

    # Index 0 = Real, Index 1 = Fake (or vice versa according to CLASS_NAMES)
    if CLASS_NAMES[0].lower() in ['real', 'authentic']:
        real_prob = prob_0
        fake_prob = prob_1
    else:
        fake_prob = prob_0
        real_prob = prob_1

    confidence = real_prob if verdict.lower() in ['real', 'authentic'] else fake_prob

    # 6. Generate Forensic Visual Overlays with Safe Resizing
    resized_face = cv2.resize(face_rgb, (224, 224))

    overlay = resized_face.copy()
    if cam_mask is not None:
        try:
            if isinstance(cam_mask, torch.Tensor):
                cam_mask = cam_mask.detach().cpu().numpy()
            
            # Ensure cam_mask is resized to 224x224 before color map blending
            cam_mask = cv2.resize(cam_mask.astype(np.float32), (224, 224))
            cam_mask = np.clip(cam_mask, 0.0, 1.0)
            
            heatmap = cv2.applyColorMap(np.uint8(255 * cam_mask), cv2.COLORMAP_JET)
            heatmap = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)
            overlay = np.uint8(0.4 * heatmap + 0.6 * resized_face)
        except Exception as overlay_err:
            print(f"[DeepGuard] Heatmap overlay blend error: {overlay_err}")
            overlay = resized_face

    cropped_b64 = encode_b64(resized_face)
    gradcam_b64 = encode_b64(overlay)

    return {
        'verdict': verdict,
        'confidence': round(confidence, 2),
        'fake_prob': round(fake_prob, 2),
        'real_prob': round(real_prob, 2),
        'latency_ms': latency_ms,
        'face_detected': bool(face_detected),
        'model_used': model_name.upper(),
        'cropped_face': cropped_b64,
        'gradcam_overlay': gradcam_b64
    }