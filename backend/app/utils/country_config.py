"""BIMSTEC country configuration and emergency numbers."""
from __future__ import annotations

from typing import Dict, Optional

EMERGENCY_NUMBERS: Dict[str, Dict[str, str]] = {
    "IN": {"ambulance": "108", "police": "100", "fire": "101"},
    "BD": {"ambulance": "999", "police": "999", "fire": "999"},
    "LK": {"ambulance": "1990", "police": "119", "fire": "110"},
    "NP": {"ambulance": "102", "police": "100", "fire": "101"},
    "MM": {"ambulance": "192", "police": "199", "fire": "191"},
    "TH": {"ambulance": "1669", "police": "191", "fire": "199"},
    "BT": {"ambulance": "112", "police": "113", "fire": "110"},
    "MV": {"ambulance": "102", "police": "119", "fire": "118"},
}

# Rough lat/lng bounding boxes for country detection
COUNTRY_BOUNDS: Dict[str, Dict[str, float]] = {
    "IN": {"south": 6.0, "north": 37.1, "west": 68.0, "east": 97.4},
    "BD": {"south": 20.3, "north": 26.7, "west": 88.0, "east": 92.7},
    "LK": {"south": 5.9, "north": 9.9, "west": 79.5, "east": 81.9},
    "NP": {"south": 26.3, "north": 30.5, "west": 80.0, "east": 88.2},
    "MM": {"south": 9.5, "north": 28.5, "west": 92.0, "east": 101.2},
    "TH": {"south": 5.5, "north": 20.5, "west": 97.5, "east": 105.7},
    "BT": {"south": 26.7, "north": 28.3, "west": 88.7, "east": 92.1},
    "MV": {"south": -0.7, "north": 7.1, "west": 72.6, "east": 73.8},
}

DEFAULT_COUNTRY = "IN"


def detect_country(lat: float, lng: float) -> str:
    """Detect country code from coordinates using bounding boxes."""
    for code, bounds in COUNTRY_BOUNDS.items():
        if (
            bounds["south"] <= lat <= bounds["north"]
            and bounds["west"] <= lng <= bounds["east"]
        ):
            return code
    return DEFAULT_COUNTRY


def get_emergency_numbers(country_code: str) -> Dict[str, str]:
    """Return emergency numbers for a country code."""
    return EMERGENCY_NUMBERS.get(country_code.upper(), EMERGENCY_NUMBERS[DEFAULT_COUNTRY])


def get_ambulance_number(lat: float, lng: float) -> str:
    country = detect_country(lat, lng)
    return get_emergency_numbers(country).get("ambulance", "108")
