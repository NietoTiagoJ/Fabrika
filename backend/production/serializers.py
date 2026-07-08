from decimal import Decimal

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


def decimal_to_str(value):
    if value in [None, ""]:
        return "0"

    try:
        return str(Decimal(str(value)))
    except Exception:
        return "0"


def safe_list(relation):
    if relation is None:
        return []

    if hasattr(relation, "all"):
        return list(relation.all())

    try:
        return list(relation)
    except Exception:
        return []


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

    main_piece_name = serializers.SerializerMethodField()
    materials_summary = serializers.SerializerMethodField()
    materials_summary_text = serializers.SerializerMethodField()
    services_summary = serializers.SerializerMethodField()
    services_summary_text = serializers.SerializerMethodField()
    printer_summary = serializers.SerializerMethodField()
    production_short_status = serializers.SerializerMethodField()
    production_short_status_label = serializers.SerializerMethodField()

    quality_approved = serializers.SerializerMethodField()
    has_open_jobs = serializers.SerializerMethodField()
    has_open_reservations = serializers.SerializerMethodField()
    has_material_reservations = serializers.SerializerMethodField()
    can_confirm_planning = serializers.SerializerMethodField()
    can_confirm_materials = serializers.SerializerMethodField()
    can_start_production = serializers.SerializerMethodField()
    can_close = serializers.SerializerMethodField()
    close_blockers = serializers.SerializerMethodField()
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
            "main_piece_name",
            "materials_summary",
            "materials_summary_text",
            "services_summary",
            "services_summary_text",
            "printer_summary",
            "production_short_status",
            "production_short_status_label",
            "quality_approved",
            "has_open_jobs",
            "has_open_reservations",
            "has_material_reservations",
            "can_confirm_planning",
            "can_confirm_materials",
            "can_start_production",
            "can_close",
            "close_blockers",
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
            "main_piece_name",
            "materials_summary",
            "materials_summary_text",
            "services_summary",
            "services_summary_text",
            "printer_summary",
            "production_short_status",
            "production_short_status_label",
            "quality_approved",
            "has_open_jobs",
            "has_open_reservations",
            "has_material_reservations",
            "can_confirm_planning",
            "can_confirm_materials",
            "can_start_production",
            "can_close",
            "close_blockers",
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

    def get_main_piece_name(self, obj):
        order_item = getattr(obj, "order_item", None)

        if order_item and getattr(order_item, "name", ""):
            return order_item.name

        product = getattr(obj, "product", None)

        if product and getattr(product, "name", ""):
            return product.name

        bom = getattr(obj, "bom", None)

        if bom and getattr(bom, "name", ""):
            return bom.name

        return obj.code or f"Producción #{obj.id}"

    def get_materials_summary(self, obj):
        reservations = safe_list(getattr(obj, "material_reservations", None))

        result = []

        for reservation in reservations:
            inventory = getattr(reservation, "inventory", None)

            reserved_quantity = getattr(reservation, "reserved_quantity", 0) or 0
            consumed_quantity = getattr(reservation, "consumed_quantity", 0) or 0
            released_quantity = getattr(reservation, "released_quantity", 0) or 0
            remaining_quantity = getattr(
                reservation,
                "remaining_reserved_quantity",
                None,
            )

            if remaining_quantity is None:
                try:
                    remaining_quantity = (
                        Decimal(str(reserved_quantity))
                        - Decimal(str(consumed_quantity))
                        - Decimal(str(released_quantity))
                    )
                except Exception:
                    remaining_quantity = 0

            result.append({
                "reservation_id": reservation.id,
                "inventory": getattr(inventory, "id", None),
                "name": getattr(inventory, "name", "") or "Material",
                "sku": getattr(inventory, "sku", "") or "",
                "unit": getattr(inventory, "unit", "") or "",
                "item_kind": getattr(inventory, "item_kind", "") or "",
                "category": getattr(inventory, "category", "") or "",
                "color": getattr(inventory, "color", "") or "",
                "brand": getattr(inventory, "brand", "") or "",
                "source": reservation.source,
                "status": reservation.status,
                "estimated_quantity": decimal_to_str(
                    getattr(reservation, "estimated_quantity", 0)
                ),
                "reserved_quantity": decimal_to_str(reserved_quantity),
                "consumed_quantity": decimal_to_str(consumed_quantity),
                "released_quantity": decimal_to_str(released_quantity),
                "remaining_quantity": decimal_to_str(remaining_quantity),
            })

        return result

    def get_materials_summary_text(self, obj):
        materials = self.get_materials_summary(obj)

        if not materials:
            return ""

        parts = []

        for material in materials:
            name = material.get("name") or "Material"
            quantity = material.get("reserved_quantity") or "0"
            unit = material.get("unit") or ""
            color = material.get("color") or ""

            label = f"{name} {quantity}{unit}".strip()

            if color:
                label = f"{label} ({color})"

            parts.append(label)

        return ", ".join(parts)

    def get_services_summary(self, obj):
        jobs = safe_list(getattr(obj, "jobs", None))

        service_job_types = [
            "design",
            "slicing",
            "post_process",
            "postprocess",
            "sanding",
            "painting",
            "assembly",
            "quality_control",
            "packaging",
            "service",
            "other",
        ]

        job_type_labels = {
            "design": "Diseño",
            "slicing": "Laminado",
            "post_process": "Postproceso",
            "postprocess": "Postproceso",
            "sanding": "Lijado",
            "painting": "Pintura",
            "assembly": "Armado",
            "quality_control": "Control de calidad",
            "packaging": "Embalaje",
            "service": "Servicio",
            "other": "Otro",
        }

        result = []

        for job in jobs:
            if job.job_type not in service_job_types:
                continue

            if job.status == "cancelled":
                continue

            result.append({
                "job_id": job.id,
                "name": job.name,
                "job_type": job.job_type,
                "job_type_label": job_type_labels.get(job.job_type, job.job_type),
                "status": job.status,
                "estimated_minutes": job.estimated_minutes,
                "actual_work_minutes": job.actual_work_minutes,
            })

        return result

    def get_services_summary_text(self, obj):
        services = self.get_services_summary(obj)

        if not services:
            return ""

        labels = []

        for service in services:
            label = service.get("job_type_label") or service.get("name") or "Servicio"

            if label not in labels:
                labels.append(label)

        return ", ".join(labels)

    def get_printer_summary(self, obj):
        jobs = safe_list(getattr(obj, "jobs", None))

        result = []
        seen = set()

        for job in jobs:
            printer = getattr(job, "printer", None)

            if not printer:
                continue

            printer_id = getattr(printer, "id", None)

            if printer_id in seen:
                continue

            seen.add(printer_id)

            result.append({
                "id": printer_id,
                "name": getattr(printer, "name", "") or "",
                "status": getattr(printer, "status", "") or "",
                "model": getattr(printer, "model", "") or "",
            })

        return result

    def get_production_short_status(self, obj):
        status = getattr(obj, "status", None)

        if status in ["finished"]:
            return "finished"

        if status in ["failed"]:
            return "failed"

        if status in ["cancelled"]:
            return "cancelled"

        if status in [
            "in_progress",
            "on_hold",
            "postprocess",
            "quality_check",
            "partially_finished",
        ]:
            return "in_progress"

        return "pending"

    def get_production_short_status_label(self, obj):
        short_status = self.get_production_short_status(obj)

        labels = {
            "pending": "Pendiente",
            "in_progress": "En curso",
            "finished": "Finalizado",
            "failed": "Fallida",
            "cancelled": "Cancelada",
        }

        return labels.get(short_status, "Pendiente")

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

        open_statuses = [
            "pending",
            "scheduled",
            "assigned",
            "ready",
            "in_progress",
            "paused",
            "blocked",
            "waiting_material",
            "waiting_approval",
        ]

        if hasattr(jobs, "filter"):
            return jobs.filter(status__in=open_statuses).exists()

        return any(
            getattr(job, "status", None) in open_statuses
            for job in jobs
        )

    def get_has_material_reservations(self, obj):
        reservations = getattr(obj, "material_reservations", None)

        if reservations is None:
            return False

        if hasattr(reservations, "filter"):
            return reservations.exists()

        return any(
            getattr(reservation, "id", None) is not None
            for reservation in reservations
        )

    def get_has_open_reservations(self, obj):
        reservations = getattr(obj, "material_reservations", None)

        if reservations is None:
            return False

        open_statuses = [
            "active",
            "partially_consumed",
        ]

        if hasattr(reservations, "filter"):
            return reservations.filter(status__in=open_statuses).exists()

        return any(
            getattr(reservation, "status", None) in open_statuses
            for reservation in reservations
        )

    def get_can_confirm_planning(self, obj):
        if getattr(obj, "status", None) != "pending":
            return False

        jobs = getattr(obj, "jobs", None)

        if jobs is None:
            return False

        if hasattr(jobs, "order_by"):
            main_job = jobs.order_by("id").first()
        else:
            jobs_list = safe_list(jobs)
            main_job = jobs_list[0] if jobs_list else None

        if not main_job:
            return False

        printer_assigned = getattr(main_job, "printer", None) is not None
        estimated_minutes = (
            (getattr(main_job, "estimated_minutes", 0) or 0)
            or (getattr(main_job, "estimated_print_minutes", 0) or 0)
        )
        has_material = self.get_has_open_reservations(obj)

        return printer_assigned and estimated_minutes > 0 and has_material

    def get_can_confirm_materials(self, obj):
        return (
            getattr(obj, "status", None) in ["planned", "materials_reserved"]
            and self.get_has_open_reservations(obj)
        )

    def get_can_start_production(self, obj):
        return (
            getattr(obj, "status", None) == "materials_reserved"
            and self.get_has_open_reservations(obj)
        )

    def get_can_close(self, obj):
        return (
            self.get_quality_approved(obj)
            and not self.get_has_open_jobs(obj)
            and not self.get_has_open_reservations(obj)
        )

    def get_close_blockers(self, obj):
        blockers = []

        if not self.get_quality_approved(obj):
            blockers.append("quality")

        if self.get_has_open_jobs(obj):
            blockers.append("open_jobs")

        if self.get_has_open_reservations(obj):
            blockers.append("open_reservations")

        return blockers

    def get_next_action(self, obj):
        status = getattr(obj, "status", None)

        if status in ["finished", "cancelled", "failed"]:
            return None

        if status == "pending":
            return "mark-planned"

        if status == "planned":
            return "confirm-materials"

        if status == "materials_reserved":
            return "start"

        if status == "in_progress":
            jobs = getattr(obj, "jobs", None)

            if jobs is None:
                return "send-to-quality"

            try:
                has_open_print_job = (
                    jobs
                    .filter(job_type__in=["print", "printing"])
                    .exclude(status__in=["finished", "cancelled", "failed"])
                    .exists()
                )
            except Exception:
                has_open_print_job = any(
                    getattr(job, "job_type", None) in ["print", "printing"]
                    and getattr(job, "status", None) not in ["finished", "cancelled", "failed"]
                    for job in safe_list(jobs)
                )

            return "finish-print-job" if has_open_print_job else "send-to-quality"

        if status == "postprocess":
            return "send-to-quality"

        if status in ["quality_check", "partially_finished"]:
            return "approve-quality" if not self.get_quality_approved(obj) else "close"

        return None

    def get_next_action_label(self, obj):
        action = self.get_next_action(obj)

        mapping = {
            "mark-planned": "Confirmar planificación",
            "confirm-materials": "Confirmar materiales",
            "start": "Iniciar producción",
            "finish-print-job": "Finalizar impresión",
            "send-to-quality": "Enviar a calidad",
            "approve-quality": "Aprobar control de calidad",
            "close": "Cerrar producción",
        }

        return mapping.get(action, "")