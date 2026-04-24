from __future__ import annotations
import warnings
warnings.filterwarnings("ignore", message=".*media.width.pixel.*")
from pathlib import Path
from rich.console import Console
from ticket_agent import handlers

console = Console(highlight=False)


def _print_logo(p, logo_path: str) -> None:
    if not logo_path:
        return
    path = Path(logo_path)
    if not path.exists():
        console.print(f"[yellow]Logo no encontrado:[/yellow] {logo_path}")
        return
    try:
        from PIL import Image
        img = Image.open(path).convert("RGB")
        target_width = 384
        ratio = target_width / img.width
        img = img.resize((target_width, int(img.height * ratio)), Image.LANCZOS)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            p.image(img)
    except Exception as e:
        console.print(f"[yellow]No se pudo imprimir el logo:[/yellow] {e}")


def _reset_margin(p) -> None:
    # GS L 0 0 — establece margen izquierdo en 0
    try:
        p._raw(b'\x1d\x4c\x00\x00')
    except Exception:
        pass


def _print_qr(p, pedido_id: int) -> None:
    try:
        p.set(align="center")
        p.text(f"\nPedido #{pedido_id}\n")
        p.qr(str(pedido_id), size=10, center=True)
        p.text("\n")
        p.set(align="left")
    except Exception as e:
        console.print(f"[yellow]No se pudo imprimir QR:[/yellow] {e}")


class ConsolePrinter:
    def __init__(self, logo_path: str = ""):
        self._logo = logo_path

    def print_ticket(self, pedido: handlers.Pedido) -> None:
        lines = handlers.format_ticket(pedido)
        console.print("\n[bold cyan]--- TICKET (modo consola) ---[/bold cyan]")
        if self._logo:
            console.print(f"[dim][logo: {self._logo}][/dim]")
        for line in lines:
            console.print(line)
        console.print(f"[dim][QR: Pedido #{pedido.id}][/dim]")


class SerialPrinter:
    def __init__(self, port: str, baudrate: int, logo_path: str = ""):
        from escpos.printer import Serial
        self._p = Serial(devfile=port, baudrate=baudrate, timeout=1)
        self._logo = logo_path

    def print_ticket(self, pedido: handlers.Pedido) -> None:
        _reset_margin(self._p)
        _print_logo(self._p, self._logo)
        lines = handlers.format_ticket(pedido)
        self._p.set(align="left")
        for line in lines:
            self._p.text(line + "\n")
        _print_qr(self._p, pedido.id)
        self._p.cut()


class Win32Printer:
    def __init__(self, printer_name: str, logo_path: str = ""):
        from escpos.printer import Win32Raw
        self._p = Win32Raw(printer_name)
        try:
            self._p.profile.profile_data.setdefault("media", {}).setdefault("width", {})["pixels"] = 384
        except Exception:
            pass
        self._logo = logo_path

    def print_ticket(self, pedido: handlers.Pedido) -> None:
        _reset_margin(self._p)
        _print_logo(self._p, self._logo)
        lines = handlers.format_ticket(pedido)
        self._p.set(align="left")
        for line in lines:
            self._p.text(line + "\n")
        _print_qr(self._p, pedido.id)
        self._p.cut()


class UsbPrinter:
    def __init__(self, vendor: str, product: str, logo_path: str = ""):
        from escpos.printer import Usb
        self._p = Usb(int(vendor, 16), int(product, 16))
        self._logo = logo_path

    def print_ticket(self, pedido: handlers.Pedido) -> None:
        _reset_margin(self._p)
        _print_logo(self._p, self._logo)
        lines = handlers.format_ticket(pedido)
        self._p.set(align="left")
        for line in lines:
            self._p.text(line + "\n")
        _print_qr(self._p, pedido.id)
        self._p.cut()


def build(cfg: dict):
    logo = cfg.get("logo_path", "")
    t = cfg.get("printer_type", "console")

    if t == "serial":
        return SerialPrinter(cfg["printer_port"], cfg["printer_baudrate"], logo)
    if t == "win32":
        return Win32Printer(cfg["printer_name"], logo)
    if t == "usb":
        return UsbPrinter(cfg["usb_vendor"], cfg["usb_product"], logo)

    return ConsolePrinter(logo)
