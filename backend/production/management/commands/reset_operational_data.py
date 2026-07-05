from django.core.management.base import BaseCommand, CommandError

from orders.models import Order, OrderItem
from production.models import ProductionQueue, ProductionJob, ProductionMaterialReservation, ProductionConsumption, ProductionFailure, QualityCheck, ProductionEvent
from quotes.models import Quote


class Command(BaseCommand):
    help = "Elimina datos operativos de prueba de forma segura y sin borrar clientes/empresas/usuarios. Requiere --yes para ejecutarse."

    def add_arguments(self, parser):
        parser.add_argument("--yes", action="store_true", help="Confirmar la ejecución del reset operativo.")
        parser.add_argument("--dry-run", action="store_true", help="Mostrar qué se eliminaría sin borrar nada.")

    def handle(self, *args, **options):
        if not options["yes"]:
            raise CommandError("Este comando es destructivo. Requiere --yes para ejecutarse.")

        dry_run = options.get("dry_run", False)

        models_to_clear = [
            (ProductionEvent, "eventos de producción"),
            (QualityCheck, "checks de calidad"),
            (ProductionFailure, "fallas"),
            (ProductionConsumption, "consumos"),
            (ProductionMaterialReservation, "reservas"),
            (ProductionJob, "jobs"),
            (ProductionQueue, "colas"),
            (OrderItem, "líneas de pedido"),
            (Order, "pedidos"),
            (Quote, "presupuestos"),
        ]

        counts = []
        total = 0
        for model, label in models_to_clear:
            count = model.objects.count()
            counts.append((label, count))
            total += count

        if dry_run:
            self.stdout.write(self.style.WARNING(f"Dry run: se borrarían {total} registros."
                f"\n" + "\n".join(f"- {label}: {count}" for label, count in counts)))
            return

        for model, label in models_to_clear:
            deleted, _ = model.objects.all().delete()
            self.stdout.write(self.style.WARNING(f"Eliminados {deleted} registros de {label}."))

        self.stdout.write(self.style.SUCCESS("Reset operativo completado. No se tocaron empresas, clientes, usuarios ni inventario base."))
