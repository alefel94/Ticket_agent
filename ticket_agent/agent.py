import time
import socketio
from rich.console import Console
from ticket_agent import config, handlers, printer

console = Console(highlight=False)


def run(cfg: dict | None = None) -> None:
    if cfg is None:
        cfg = config.load()

    server_url = cfg["server_url"]
    delay = cfg["reconnect_delay"]

    # Verificar que la impresora responde al arrancar
    _init_printer(cfg)

    sio = socketio.Client(reconnection=False, logger=False, engineio_logger=False)

    @sio.event
    def connect():
        console.print(f"[green]Conectado[/green] a {server_url}")

    @sio.event
    def disconnect():
        console.print("[yellow]Desconectado del servidor[/yellow]")

    @sio.on("imprimir_ticket")
    def on_print(data):
        console.print(f"[cyan]Ticket recibido:[/cyan] {data}")
        pedido = handlers.parse(data)
        if pedido is None:
            return
        try:
            # Conexión fresca para cada ticket — evita que Win32 quede en mal estado
            p = printer.build(cfg)
            p.print_ticket(pedido)
            console.print(f"[green]Ticket #{pedido.id} impreso OK[/green]")
        except Exception as e:
            console.print(f"[red]Error al imprimir:[/red] {e}")

    console.print(f"[bold]Ticket Agent iniciado[/bold] -> apuntando a [cyan]{server_url}[/cyan]")
    console.print("Presiona [bold]Ctrl+C[/bold] para detener.\n")

    while True:
        try:
            sio.connect(server_url)
            sio.wait()
        except socketio.exceptions.ConnectionError:
            console.print(
                f"[red]Sin conexion.[/red] Reintentando en {delay}s... "
                f"([dim]{server_url}[/dim])"
            )
            time.sleep(delay)
        except KeyboardInterrupt:
            console.print("\n[bold]Agente detenido.[/bold]")
            break
        finally:
            if sio.connected:
                sio.disconnect()


def _init_printer(cfg: dict):
    try:
        printer.build(cfg)
        console.print(f"[green]Impresora lista[/green] (tipo: {cfg.get('printer_type')})")
    except Exception as e:
        console.print(f"[yellow]No se pudo verificar impresora:[/yellow] {e}")
