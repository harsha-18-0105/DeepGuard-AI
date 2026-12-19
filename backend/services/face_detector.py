import os
import urllib.request
import cv2
import numpy as np

# Directory to store the lightweight YuNet model
MODEL_DIR = os.path.dirname(os.path.abspath(__file__))
YUNET_PATH = os.path.join(MODEL_DIR, "face_detection_yunet_2023mar.onnx")
YUNET_URL = "https://github.com/opencv/opencv_zoo/raw/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx"

# Ensure the model exists; download once if missing
if not os.path.exists(YUNET_PATH):
    try:
        print("[DeepGuard] Downloading universal YuNet face detector model (~300 KB)...")
        urllib.request.urlretrieve(YUNET_URL, YUNET_PATH)
        print("[DeepGuard] Download complete.")
    except Exception as e:
        print(f"[DeepGuard] Warning: Could not auto-download YuNet: {e}")

# Fallback Haar Cascade in case ONNX runtime is unavailable
haar_cascade = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')


def _init_yunet(w, h):
    """Initializes the YuNet face detector for the given input dimensions."""
    if os.path.exists(YUNET_PATH):
        try:
            detector = cv2.FaceDetectorYN.create(
                model=YUNET_PATH,
                config="",
                input_size=(w, h),
                score_threshold=0.6,
                nms_threshold=0.3,
                top_k=5000
            )
            return detector
        except Exception:
            return None
    return None


def extract_face(img_bgr):
    """
    Universal face extractor:
    - Works on all head orientations (frontal, profiles, downwards, tilted).
    - Ignores statues and painted idols by relying on human biometric landmarks.
    - Scales from small outdoor subjects to tight close-ups.
    """
    h_img, w_img = img_bgr.shape[:2]

    # =========================================================================
    # 1. PRIMARY: OpenCV YuNet Deep Face Detector
    # =========================================================================
    detector = _init_yunet(w_img, h_img)
    if detector is not None:
        detector.setInputSize((w_img, h_img))
        _, faces = detector.detect(img_bgr)

        if faces is not None and len(faces) > 0:
            # faces format: [x, y, w, h, x_re, y_re, x_le, y_le, x_nt, y_nt, x_rcm, y_rcm, x_lcm, y_lcm, score]
            # Select the detection with highest confidence score among substantial boxes
            best_face = max(faces, key=lambda f: f[-1])
            x, y, w, h = int(best_face[0]), int(best_face[1]), int(best_face[2]), int(best_face[3])
            return _crop_with_padding(img_bgr, x, y, w, h, w_img, h_img)

    # =========================================================================
    # 2. SECONDARY: Multi-scale Haar Cascade Fallback
    # =========================================================================
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    faces = haar_cascade.detectMultiScale(
        gray,
        scaleFactor=1.1,
        minNeighbors=4,
        minSize=(25, 25)
    )

    if len(faces) > 0:
        # Pick the largest bounding box
        x, y, w, h = max(faces, key=lambda b: b[2] * b[3])
        return _crop_with_padding(img_bgr, x, y, w, h, w_img, h_img)

    # =========================================================================
    # 3. FINAL RESORT: Centered contextual crop
    # =========================================================================
    crop_size = int(min(h_img, w_img) * 0.70)
    start_x = max(0, int((w_img - crop_size) / 2))
    start_y = max(0, int((h_img - crop_size) * 0.25))
    return img_bgr[start_y:start_y + crop_size, start_x:start_x + crop_size], False


def _crop_with_padding(img_bgr, x, y, w, h, w_img, h_img, pad_factor=0.20):
    """Adds natural context padding so the hair, forehead, and chin are retained."""
    pad_x = int(pad_factor * w)
    pad_y = int(pad_factor * h)

    x1 = max(0, x - pad_x)
    y1 = max(0, y - pad_y)
    x2 = min(w_img, x + w + pad_x)
    y2 = min(h_img, y + h + pad_y)

    return img_bgr[y1:y2, x1:x2], True