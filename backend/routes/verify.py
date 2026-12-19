import os
import sys

# Guarantee backend directory is in sys.path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(CURRENT_DIR)

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from flask import Blueprint, request, jsonify
from services.predictor import run_prediction
from database.db_manager import log_verification

verify_bp = Blueprint('verify', __name__)

@verify_bp.route('/verify', methods=['POST'])
def verify():
    if 'file' not in request.files:
        return jsonify({'error': 'No file supplied'}), 400
    
    file = request.files['file']
    model_name = request.form.get('model', 'efficientnet')
    
    try:
        result = run_prediction(file.read(), model_name=model_name)
        
        # Save numbers AND images to SQLite
        log_verification(
            model_used=result['model_used'],
            verdict=result['verdict'],
            confidence=result['confidence'],
            latency_ms=result['latency_ms'],
            face_detected=result['face_detected'],
            cropped_face=result.get('cropped_face'),
            gradcam_overlay=result.get('gradcam_overlay')
        )
        
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500