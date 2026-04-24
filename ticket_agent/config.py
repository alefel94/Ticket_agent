import json
from pathlib import Path
from typing import Literal

CONFIG_PATH = Path.home() / ".ticket-agent.json"

DEFAULTS = {
    # Conexión
    "server_url": "http://localhost:3000",
    "reconnect_delay": 5,
    # Impresora
    "printer_type": "win32",
    "printer_port": "COM3",
    "printer_baudrate": 9600,
    "printer_name": "",
    "usb_vendor": "",
    "usb_product": "",
    "logo_path": "",
    # Datos de la empresa (editables desde la app)
    "empresa_nombre": "DISTRIBUIDORA DE CARNES LA FORTALEZA S DE R.L. DE C.V.",
    "empresa_tipo_venta": "Mayoreo y Menudeo",
    "empresa_dir1": "Venustiano Carranza #710C",
    "empresa_dir2": "Col. Vicente Guerrero C.P. 45200, Zapopan, Jal.",
    "empresa_telefonos": "3317369876, 3311126369",
    "empresa_leyenda": "FAVOR DE LEER: Por ser producto perecedero NO SE ACEPTAN DEVOLUCIONES",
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
