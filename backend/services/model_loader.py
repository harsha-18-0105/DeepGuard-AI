import os
import torch
import torch.nn as nn
from torchvision import models, transforms
from config import DEVICE, EFFICIENTNET_PATH, MOBILENET_PATH

class ModelManager:
    def __init__(self):
        self.models = {}
        self.load_models()

    def _build_efficientnet(self):
        m = models.efficientnet_b0(weights=None)
        in_feat = m.classifier[1].in_features
        m.classifier = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(in_feat, 128),
            nn.ReLU(),
            nn.Linear(128, 2)
        )
        
        # Verify file presence explicitly
        if not os.path.exists(EFFICIENTNET_PATH):
            raise FileNotFoundError(
                f"\n[CRITICAL ERROR] Model file NOT found at: {os.path.abspath(EFFICIENTNET_PATH)}\n"
                f"Please ensure 'deepguard_efficientnet_b0_best.pth' is inside the 'models' directory."
            )
            
        print(f"--> [ModelManager] Loading EfficientNet weights from: {EFFICIENTNET_PATH}")
        state_dict = torch.load(EFFICIENTNET_PATH, map_location=DEVICE)
        m.load_state_dict(state_dict)
        print("--> [ModelManager] EfficientNet-B0 weights loaded successfully!")

        m = m.to(DEVICE).eval()
        for p in m.features[-1].parameters():
            p.requires_grad = True
        return m

    def _build_mobilenet(self):
        m = models.mobilenet_v2(weights=None)
        in_feat = m.classifier[1].in_features
        m.classifier = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(in_feat, 128),
            nn.ReLU(),
            nn.Linear(128, 2)
        )
        if os.path.exists(MOBILENET_PATH):
            m.load_state_dict(torch.load(MOBILENET_PATH, map_location=DEVICE))
        m = m.to(DEVICE).eval()
        for p in m.features[-1].parameters():
            p.requires_grad = True
        return m

    def load_models(self):
        self.models['efficientnet'] = self._build_efficientnet()
        self.models['mobilenet'] = self._build_mobilenet()

    def get_model(self, name):
        return self.models.get(name.lower(), self.models['efficientnet'])

model_manager = ModelManager()

infer_transforms = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
])