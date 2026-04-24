import click
from rich.console import Console
from rich.table import Table
from ticket_agent import config, agent, handlers, printer

console = Console(highlight=False)


@click.group()
def main():
    """Agente de impresion de tickets via Socket.IO."""
    pass


@main.command()
def start():
    """Inicia el agente y espera pedidos del servidor."""
    agent.run()


@main.group()
def cfg():
    """Comandos de configuracion."""
    pass


@cfg.command("show")
def cfg_show():
    """Muestra la configuracion actual."""
    data = config.show()
    table = Table(title="Configuracion actual", show_header=True)
    table.add_column("Clave", style="cyan")
    table.add_column("Valor", style="white")
    for k, v in data.items():
        table.add_row(k, str(v))
    console.print(table)
    console.print(f"[dim]Archivo: {config.CONFIG_PATH}[/dim]")


@cfg.command("set")
@click.argument("key")
@click.argument("value")
def cfg_set(key, value):
    """Establece un valor de configuracion. Ej: ticket-agent cfg set server_url http://..."""
    try:
        cfg_data = config.load()
        current = cfg_data.get(key)
        if isinstance(current, int):
            value = int(value)
        elif isinstance(current, float):
            value = float(value)

        config.set_key(key, value)
        console.print(f"[green]OK[/green] {key} = [cyan]{value}[/cyan]")
    except KeyError as e:
        console.print(f"[red]Error:[/red] {e}")


@main.command("test-print")
def test_print():
    """Envia un ticket de prueba directamente a la impresora."""
    cfg_data = config.load()
    from datetime import date
    pedido = handlers.Pedido(
        id=999,
        nombre_comercial="CARNICERIA EL RANCHO",
        rfc="CRA-850312-AB3",
        domicilio="Av. Patria #1452, Zapopan, Jal.",
        telefono="3312345678",
        fecha=date.today().strftime("%d/%m/%Y"),
        ruta="Ruta 3 - Norte",
        condiciones_pago="Credito 15 dias",
        items=[
            handlers.Item(descripcion="Pierna y Muslo",    kg=166.7, precio_kg=120.00, total=20004.00),
            handlers.Item(descripcion="Alitas",  kg=3.2,   precio_kg=145.00, total=464.00),
            handlers.Item(descripcion="Pollo rosticero",     kg=2.0,   precio_kg=98.50,  total=197.00),
        ],
        total=20665.00,
    )

    console.print("[bold]Enviando ticket de prueba...[/bold]")
    try:
        p = printer.build(cfg_data)
        p.print_ticket(pedido)
        console.print("[green]Ticket de prueba enviado correctamente.[/green]")
    except Exception as e:
        console.print(f"[red]Error:[/red] {e}")
        console.print("[dim]Tip: usa 'ticket-agent cfg set printer_type console' para probar sin impresora.[/dim]")
