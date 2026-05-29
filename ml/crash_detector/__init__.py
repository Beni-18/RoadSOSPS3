# RoadSOS Crash Detector Package
from .model import build_crash_detector_model, compile_model
from .train import train_model
from .evaluate import evaluate_model

__version__ = "1.0.0"
__all__ = ["build_crash_detector_model", "compile_model", "train_model", "evaluate_model"]
