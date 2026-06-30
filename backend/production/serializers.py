from rest_framework import serializers

from .models import (
    ProductionQueue,
    ProductionJob,
    ProductionEvent,
    ProductionFailure,
    ProductionMaterialReservation,
    ProductionConsumption,
    QualityCheck,
)


class ProductionEventSerializer(serializers.ModelSerializer):
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )

    class Meta:
        model = ProductionEvent
        fields = "__all__"
        read_only_fields = [
            "created_at",
        ]


class ProductionMaterialReservationSerializer(serializers.ModelSerializer):
    inventory_name = serializers.CharField(
        source="inventory.name",
        read_only=True,
    )
    inventory_sku = serializers.CharField(
        source="inventory.sku",
        read_only=True,
    )
    inventory_unit = serializers.CharField(
        source="inventory.unit",
        read_only=True,
    )

    class Meta:
        model = ProductionMaterialReservation
        fields = "__all__"
        read_only_fields = [
            "queue",
            "remaining_reserved_quantity",
            "status",
            "created_at",
            "updated_at",
        ]


class ProductionConsumptionSerializer(serializers.ModelSerializer):
    inventory_name = serializers.CharField(
        source="inventory.name",
        read_only=True,
    )
    inventory_sku = serializers.CharField(
        source="inventory.sku",
        read_only=True,
    )
    created_by_username = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )

    class Meta:
        model = ProductionConsumption
        fields = "__all__"
        read_only_fields = [
            "unit_cost_snapshot",
            "total_cost",
            "created_at",
        ]


class ProductionFailureSerializer(serializers.ModelSerializer):
    reported_by_username = serializers.CharField(
        source="reported_by.username",
        read_only=True,
    )

    class Meta:
        model = ProductionFailure
        fields = "__all__"
        read_only_fields = [
            "total_loss_cost",
            "created_at",
            "resolved_at",
        ]


class QualityCheckSerializer(serializers.ModelSerializer):
    checked_by_username = serializers.CharField(
        source="checked_by.username",
        read_only=True,
    )

    class Meta:
        model = QualityCheck
        fields = "__all__"
        read_only_fields = [
            "checked_at",
            "created_at",
            "updated_at",
        ]


class ProductionJobSerializer(serializers.ModelSerializer):
    events = ProductionEventSerializer(many=True, read_only=True)
    failures = ProductionFailureSerializer(many=True, read_only=True)
    material_reservations = ProductionMaterialReservationSerializer(many=True, read_only=True)
    consumptions = ProductionConsumptionSerializer(many=True, read_only=True)

    printer_name = serializers.CharField(
        source="printer.name",
        read_only=True,
    )
    assigned_to_username = serializers.CharField(
        source="assigned_to.username",
        read_only=True,
    )

    class Meta:
        model = ProductionJob
        fields = "__all__"
        read_only_fields = [
            "can_start",
            "is_overdue",
            "started_at",
            "finished_at",
            "paused_at",
            "blocked_at",
            "created_at",
            "updated_at",
        ]


class ProductionQueueSerializer(serializers.ModelSerializer):
    jobs = ProductionJobSerializer(many=True, read_only=True)
    events = ProductionEventSerializer(many=True, read_only=True)
    failures = ProductionFailureSerializer(many=True, read_only=True)
    material_reservations = ProductionMaterialReservationSerializer(many=True, read_only=True)
    consumptions = ProductionConsumptionSerializer(many=True, read_only=True)
    quality_checks = QualityCheckSerializer(many=True, read_only=True)

    order_number = serializers.CharField(
        source="order.order_number",
        read_only=True,
    )
    client_name = serializers.SerializerMethodField()
    product_name = serializers.CharField(
        source="product.name",
        read_only=True,
    )
    product_sku = serializers.CharField(
        source="product.sku",
        read_only=True,
    )
    bom_name = serializers.CharField(
        source="bom.name",
        read_only=True,
    )
    quality_approved = serializers.SerializerMethodField()
    has_open_jobs = serializers.SerializerMethodField()
    has_open_reservations = serializers.SerializerMethodField()
    can_close = serializers.SerializerMethodField()
    next_action = serializers.SerializerMethodField()
    next_action_label = serializers.SerializerMethodField()

    class Meta:
        model = ProductionQueue
        fields = [
            *[field.name for field in ProductionQueue._meta.fields],
            "jobs",
            "events",
            "failures",
            "material_reservations",
            "consumptions",
            "quality_checks",
            "order_number",
            "client_name",
            "product_name",
            "product_sku",
            "bom_name",
            "quality_approved",
            "has_open_jobs",
            "has_open_reservations",
            "can_close",
            "next_action",
            "next_action_label",
        ]
        read_only_fields = [
            "code",
            "quantity_pending",
            "progress_percent",
            "is_overdue",
            "production_started_at",
            "finished_at",
            "estimated_total_minutes",
            "actual_work_minutes",
            "waiting_minutes",
            "paused_minutes",
            "blocked_minutes",
            "failure_cost",
            "total_estimated_cost",
            "total_real_cost",
            "created_at",
            "updated_at",
            "quality_approved",
            "has_open_jobs",
            "has_open_reservations",
            "can_close",
            "next_action",
            "next_action_label",
        ]

    def get_client_name(self, obj):
        if not obj.order or not getattr(obj.order, "client", None):
            return ""

        client = obj.order.client

        if getattr(client, "business_name", None):
            return client.business_name

        first_name = getattr(client, "first_name", "") or ""
        last_name = getattr(client, "last_name", "") or ""

        full_name = f"{first_name} {last_name}".strip()

        return full_name or str(client)

    def get_quality_approved(self, obj):
        checks = getattr(obj, "quality_checks", None)

        if checks is None:
            return False

        if hasattr(checks, "filter"):
            return checks.filter(result="approved").exists()

        return any(getattr(check, "result", None) == "approved" for check in checks)

    def get_has_open_jobs(self, obj):
        jobs = getattr(obj, "jobs", None)

        if jobs is None:
            return False

        if hasattr(jobs, "filter"):
            return jobs.filter(
                status__in=[
                    "pending",
                    "scheduled",
                    "assigned",
                    "ready",
                    "in_progress",
                    "paused",
                    "blocked",
                    "waiting_material",
                    "waiting_approval",
                ],
            ).exists()

        return any(
            getattr(job, "status", None) not in ["finished", "cancelled", "failed"]
            for job in jobs
        )

    def get_has_open_reservations(self, obj):
        reservations = getattr(obj, "material_reservations", None)

        if reservations is None:
            return False

        if hasattr(reservations, "filter"):
            return reservations.filter(status__in=["active", "partially_consumed"]).exists()

        return any(
            getattr(reservation, "status", None) in ["active", "partially_consumed"]
            for reservation in reservations
        )

    def get_can_close(self, obj):
        return self.get_quality_approved(obj) and not self.get_has_open_jobs(obj) and not self.get_has_open_reservations(obj)

    def get_next_action(self, obj):
        status = getattr(obj, "status", None)

        if status in ["finished", "cancelled", "failed"]:
            return None

        if status == "pending":
            return "approve_planning"

        if status == "planned":
            return "confirm_materials"

        if status == "materials_reserved":
            return "start_production"

        if status == "in_progress":
            return "finish_print_job"

        if status == "postprocess":
            return "send_to_quality"

        if status in ["quality_check", "partially_finished"]:
            return "approve_quality" if not self.get_quality_approved(obj) else "close"

        return None

    def get_next_action_label(self, obj):
        action = self.get_next_action(obj)

        mapping = {
            "approve_planning": "Aprobar planificación",
            "confirm_materials": "Confirmar materiales",
            "start_production": "Iniciar producción",
            "finish_print_job": "Finalizar impresión",
            "send_to_quality": "Enviar a calidad",
            "approve_quality": "Aprobar calidad",
            "close": "Cerrar producción",
        }

        return mapping.get(action, "")