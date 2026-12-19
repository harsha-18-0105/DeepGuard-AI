import cv2
import torch
import numpy as np

class GradCAM:
    def __init__(self, model, target_layer):
        self.model = model
        self.target_layer = target_layer
        self.gradients = None
        self.activations = None
        self.hooks = []
        
        # Ensure target layer parameters permit gradient calculation
        for param in self.target_layer.parameters():
            param.requires_grad = True
            
        # Register hooks and keep handles for cleanup
        self.hooks.append(target_layer.register_forward_hook(self._save_act))
        self.hooks.append(target_layer.register_full_backward_hook(self._save_grad))

    def _save_act(self, module, inp, out):
        self.activations = out.detach()

    def _save_grad(self, module, g_in, g_out):
        self.gradients = g_out[0].detach()

    def generate(self, input_tensor, class_idx=None):
        # Grad-CAM requires gradient calculation regardless of surrounding context
        with torch.enable_grad():
            self.model.eval()
            output = self.model(input_tensor)
            
            if class_idx is None:
                class_idx = torch.argmax(output, dim=1).item()
                
            self.model.zero_grad()
            output[0, class_idx].backward()
            
            if self.gradients is None or self.activations is None:
                raise RuntimeError("Failed to compute Grad-CAM activations/gradients.")
                
            gradients = self.gradients.cpu().numpy()[0]
            activations = self.activations.cpu().numpy()[0]
            
            # Global Average Pooling of gradients across spatial dimensions
            weights = np.mean(gradients, axis=(1, 2))
            cam = np.zeros(activations.shape[1:], dtype=np.float32)
            
            for i, w in enumerate(weights):
                cam += w * activations[i, :, :]
                
            # ReLU on weighted map
            cam = np.maximum(cam, 0)
            cam = cv2.resize(cam, (224, 224))
            
            denom = np.max(cam) - np.min(cam) + 1e-8
            cam = (cam - np.min(cam)) / denom
            
            probs = torch.softmax(output, dim=1)[0]
            
        # Clean up hooks after generation to prevent memory accumulation
        for hook in self.hooks:
            hook.remove()
            
        return cam, class_idx, probs