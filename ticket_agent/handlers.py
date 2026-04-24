from pydantic import BaseModel, ValidationError
from typing import List
from rich.console import Console

console = Console(highlight=False)

WIDTH = 32


class Item(BaseModel):
    descripcion: str
    kg: float        # cantidad pedida por el cliente
    precio_kg: float
    total: float


class Pedido(BaseModel):
    id: int
    # Info del cliente
    nombre_comercial: str = ""
    rfc: str = ""
    domicilio: str = ""
    telefono: str = ""
    fecha: str = ""
    ruta: str = ""
    condiciones_pago: str = ""
    # Productos
    items: List[Item]
    # Total general
    total: float


def parse(data: dict) -> Pedido | None:
    try:
        return Pedido(**data)
    except ValidationError as e:
        console.print(f"[red]Pedido invalido, ignorando:[/red] {e.error_count()} error(es)")
        console.print(f"[dim]{data}[/dim]")
        return None


# ── Helpers de formato ────────────────────────────────────────────────────────

def _center(text: str) -> str:
    return text.center(WIDTH)[:WIDTH]


def _sep(char: str = "-") -> str:
    return char * WIDTH


def _wrap(text: str) -> list[str]:
    words = text.split()
    lines, current = [], ""
    for word in words:
        if len(current) + len(word) + (1 if current else 0) <= WIDTH:
            current = (current + " " if current else "") + word
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines or [""]


def _lfield(label: str, value: str) -> list[str]:
    prefix = f"{label}: "
    if not value:
        return [prefix]
    full = prefix + value
    # Trunca al ancho del papel para que nunca salte de línea
    return [full[:WIDTH]]


# ── Formato del ticket ────────────────────────────────────────────────────────

def format_ticket(pedido: Pedido, cfg: dict | None = None) -> list[str]:
    from ticket_agent.config import load as load_cfg
    if cfg is None:
        cfg = load_cfg()

    lines = []

    # Encabezado empresa (desde config)
    for part in _wrap(cfg.get("empresa_nombre", "")):
        lines.append(_center(part))
    lines += [
        _sep("="),
        _center(cfg.get("empresa_tipo_venta", "")),
        _sep("-"),
        cfg.get("empresa_dir1", ""),
        cfg.get("empresa_dir2", ""),
        f"Tel: {cfg.get('empresa_telefonos', '')}",
        _sep("="),
    ]

    # Datos del cliente
    lines.append(_center("DATOS DEL CLIENTE"))
    lines.append(_sep("-"))
    lines += _lfield("Nombre", pedido.nombre_comercial)
    lines += _lfield("RFC", pedido.rfc)
    lines += _lfield("Domicilio", pedido.domicilio)
    lines += _lfield("Telefono", pedido.telefono)
    lines += _lfield("Fecha", pedido.fecha)
    lines += _lfield("Ruta", pedido.ruta)
    lines += _lfield("Cond. Pago", pedido.condiciones_pago)
    lines.append(_sep("="))

    # Cabecera: Desc(13) + Kg(6) + Total(11) + 2 espacios = 32
    lines.append(f"{'Descripcion':<13} {'Kg':>6} {'Total':>11}")
    lines.append(_sep("-"))

    for item in pedido.items:
        desc = item.descripcion[:13]
        kg   = f"{item.kg:.1f}"
        tot  = f"${item.total:,.2f}"
        lines.append(f"{desc:<13} {kg:>6} {tot:>11}")
        lines.append(f"  P/Kg: ${item.precio_kg:,.2f}")

    # Total
    total_str = f"TOTAL: ${pedido.total:,.2f}"
    lines += [
        _sep("="),
        total_str.rjust(WIDTH),
        _sep("="),
    ]

    # Leyenda
    lines += _wrap(cfg.get("empresa_leyenda", ""))
    lines += [_sep("="), "", ""]

    return lines
