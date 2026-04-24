import json
from pathlib import Path
from typing import Literal

CONFIG_PATH = Path.home() / ".ticket-agent.json"

DEFAULTS = {
    "server_url": "http://localhost:3000",
    "printer_type": "serial",   # serial | win32 | usb | console
    "printer_port": "COM3",     # para serial en Windows
    "printer_baudrate": 9600,
    "printer_name": "",         # para win32 (nombre en Panel de Control)
    "usb_vendor": "",           # para USB directo (hex, ej: "0x04b8")
    "usb_product": "",          # para USB directo (hex, ej: "0x0202")
    "reconnect_delay": 5,       # segundos entre intentos de reconexión
    "logo_path": "",            # ruta absoluta al logo (PNG/JPEG)
}


def load() -> dict:
    if CONFIG_PATH.exists():
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            saved = json.load(f)
        return {**DEFAULTS, **saved}
    return dict(DEFAULTS)


def save(cfg: dict) -> None:
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def set_key(key: str, value) -> None:
    cfg = load()
    if key not in DEFAULTS:
        raise KeyError(f"Clave desconocida: '{key}'. Válidas: {list(DEFAULTS.keys())}")
    cfg[key] = value
    save(cfg)


def show() -> dict:
    return load()
