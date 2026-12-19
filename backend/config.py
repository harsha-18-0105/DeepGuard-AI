import os
import torch

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, '..', 'models')
DB_PATH = os.path.join(BASE_DIR, 'database', 'deepguard_audit.db')

DEVICE = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
CLASS_NAMES = ['Fake', 'Real']

EFFICIENTNET_PATH = os.path.join(MODELS_DIR, 'deepguard_efficientnet_b0_best.pth')
MOBILENET_PATH = os.path.join(MODELS_DIR, 'deepguard_mobilenetv2_best.pth')