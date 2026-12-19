import os
import sys

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(CURRENT_DIR)

if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from flask import Blueprint, jsonify
from database.db_manager import get_all_records

history_bp = Blueprint('history', __name__)

@history_bp.route('/history', methods=['GET'])
def get_history():
    try:
        records = get_all_records()
        return jsonify(records), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500