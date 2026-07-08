from decimal import Decimal

from rest_framework import serializers

from .models import (
    PRINTER_STATUS,
    Printer,
    PrinterMaintenance,
    PrinterModel,
    PrinterStatusLog,
    PrinterUsageLog,
)


# ============================================================
# BASE
# ============================================================

class CompanyScopedModelSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(
        source="company.name",
        read_only=True,
    )

    def get_company(self):
        request = self.context.get("request")
        if request and hasattr(request.user, "company"):
            return request.user.company
        return None

    def validate_company_relation(self, obj, field_label):
        company = self.get_company()

        if obj and company and hasattr(obj, "company_id"):
            if obj.company_id != company.id:
                raise serializers.ValidationError({
                    field_label: "El registro seleccionado pertenece a otra empresa."
                })

        return obj


# ============================================================
# PRINTER MODEL
# ============================================================

class PrinterModelSerializer(CompanyScopedModelSerializer):
    technology_label = serializers.CharField(
        source="get_technology_display",
        read_only=True,
    )

    display_name = serializers.CharField(read_only=True)
    volume_display = serializers.CharField(read_only=True)

    default_total_cost_per_hour = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        read_only=True,
    )

    class Meta:
        model = PrinterModel
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "technology_label",
            "display_name",
            "volume_display",
            "default_total_cost_per_hour",
            "created_at",
            "updated_at",
        )


# ============================================================
# PRINTER
# ============================================================

class PrinterSerializer(CompanyScopedModelSerializer):
    printer_model_display = serializers.CharField(
        source="printer_model.display_name",
        read_only=True,
    )

    status_label = serializers.CharField(
        source="get_status_display",
        read_only=True,
    )

    model_display = serializers.CharField(read_only=True)

    total_cost_per_hour = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        read_only=True,
    )

    hours_since_last_maintenance = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    hours_until_maintenance = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
    )

    maintenance_progress_percent = serializers.DecimalField(
        max_digits=8,
        decimal_places=2,
        read_only=True,
    )

    needs_maintenance = serializers.BooleanField(read_only=True)
    is_available_for_production = serializers.BooleanField(read_only=True)

    class Meta:
        model = Printer
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "printer_model_display",
            "status_label",
            "model_display",
            "total_cost_per_hour",
            "hours_since_last_maintenance",
            "hours_until_maintenance",
            "maintenance_progress_percent",
            "needs_maintenance",
            "is_available_for_production",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        printer_model = attrs.get(
            "printer_model",
            getattr(self.instance, "printer_model", None),
        )

        self.validate_company_relation(printer_model, "printer_model")

        total_print_hours = attrs.get(
            "total_print_hours",
            getattr(self.instance, "total_print_hours", Decimal("0")),
        )
        last_maintenance_hours = attrs.get(
            "last_maintenance_hours",
            getattr(self.instance, "last_maintenance_hours", Decimal("0")),
        )

        if last_maintenance_hours and total_print_hours:
            if Decimal(str(last_maintenance_hours)) > Decimal(str(total_print_hours)):
                raise serializers.ValidationError({
                    "last_maintenance_hours": "No puede superar las horas totales."
                })

        return attrs

    def _get_or_create_model_from_legacy_text(self, company, model_text):
        model_text = (model_text or "").strip()
        if not company or not model_text:
            return None

        printer_model, _ = PrinterModel.objects.get_or_create(
            company=company,
            brand="",
            name=model_text,
            defaults={
                "technology": "fdm",
                "active": True,
                "notes": "Modelo creado automáticamente desde el campo legado de impresora.",
            },
        )
        return printer_model

    def _apply_model_defaults(self, validated_data, printer_model):
        if not printer_model:
            return validated_data

        defaults = {
            "daily_capacity_hours": printer_model.default_daily_capacity_hours,
            "maintenance_interval_hours": printer_model.default_maintenance_interval_hours,
            "power_consumption_w": printer_model.default_power_consumption_w,
            "machine_cost_per_hour": printer_model.default_machine_cost_per_hour,
            "maintenance_cost_per_hour": printer_model.default_maintenance_cost_per_hour,
        }

        for field, default_value in defaults.items():
            current_value = validated_data.get(field)
            if current_value in [None, ""]:
                validated_data[field] = default_value

        if not validated_data.get("model"):
            validated_data["model"] = printer_model.display_name

        return validated_data

    def create(self, validated_data):
        company = validated_data.get("company") or self.get_company()
        printer_model = validated_data.get("printer_model")
        model_text = validated_data.get("model")

        if not printer_model and model_text:
            printer_model = self._get_or_create_model_from_legacy_text(
                company=company,
                model_text=model_text,
            )
            if printer_model:
                validated_data["printer_model"] = printer_model

        validated_data = self._apply_model_defaults(validated_data, printer_model)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        company = validated_data.get("company") or instance.company
        printer_model = validated_data.get("printer_model", instance.printer_model)
        model_text = validated_data.get("model")

        if not printer_model and model_text:
            printer_model = self._get_or_create_model_from_legacy_text(
                company=company,
                model_text=model_text,
            )
            if printer_model:
                validated_data["printer_model"] = printer_model

        return super().update(instance, validated_data)


# ============================================================
# MAINTENANCE
# ============================================================

class PrinterMaintenanceSerializer(CompanyScopedModelSerializer):
    printer_name = serializers.CharField(
        source="printer.name",
        read_only=True,
    )

    printer_model_display = serializers.CharField(
        source="printer.model_display",
        read_only=True,
    )

    maintenance_type_label = serializers.CharField(
        source="get_maintenance_type_display",
        read_only=True,
    )

    status_label = serializers.CharField(
        source="get_status_display",
        read_only=True,
    )

    class Meta:
        model = PrinterMaintenance
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "printer_name",
            "printer_model_display",
            "maintenance_type_label",
            "status_label",
            "created_by",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        printer = attrs.get(
            "printer",
            getattr(self.instance, "printer", None),
        )

        self.validate_company_relation(printer, "printer")
        return attrs


# ============================================================
# USAGE LOG
# ============================================================

class PrinterUsageLogSerializer(CompanyScopedModelSerializer):
    printer_name = serializers.CharField(
        source="printer.name",
        read_only=True,
    )

    printer_model_display = serializers.CharField(
        source="printer.model_display",
        read_only=True,
    )

    created_by_name = serializers.CharField(
        source="created_by.username",
        read_only=True,
    )

    class Meta:
        model = PrinterUsageLog
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "printer_name",
            "printer_model_display",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        printer = attrs.get(
            "printer",
            getattr(self.instance, "printer", None),
        )
        production_queue = attrs.get(
            "production_queue",
            getattr(self.instance, "production_queue", None),
        )
        production_job = attrs.get(
            "production_job",
            getattr(self.instance, "production_job", None),
        )

        self.validate_company_relation(printer, "printer")
        self.validate_company_relation(production_queue, "production_queue")
        self.validate_company_relation(production_job, "production_job")

        started_at = attrs.get(
            "started_at",
            getattr(self.instance, "started_at", None),
        )
        ended_at = attrs.get(
            "ended_at",
            getattr(self.instance, "ended_at", None),
        )

        if started_at and ended_at and ended_at < started_at:
            raise serializers.ValidationError({
                "ended_at": "La fecha/hora de fin no puede ser anterior al inicio."
            })

        return attrs


# ============================================================
# STATUS LOG
# ============================================================

class PrinterStatusLogSerializer(CompanyScopedModelSerializer):
    printer_name = serializers.CharField(
        source="printer.name",
        read_only=True,
    )

    previous_status_label = serializers.SerializerMethodField()
    new_status_label = serializers.SerializerMethodField()

    changed_by_name = serializers.CharField(
        source="changed_by.username",
        read_only=True,
    )

    class Meta:
        model = PrinterStatusLog
        fields = "__all__"
        read_only_fields = (
            "company",
            "company_name",
            "printer_name",
            "previous_status_label",
            "new_status_label",
            "changed_by",
            "changed_by_name",
            "created_at",
        )

    def _get_status_label(self, value):
        return dict(PRINTER_STATUS).get(value, value or "")

    def get_previous_status_label(self, obj):
        return self._get_status_label(obj.previous_status)

    def get_new_status_label(self, obj):
        return self._get_status_label(obj.new_status)


# ============================================================
# ACTION SERIALIZERS
# ============================================================

class PrinterChangeStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=PRINTER_STATUS)
    reason = serializers.CharField(required=False, allow_blank=True)


class PrinterRegisterHoursSerializer(serializers.Serializer):
    hours = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("0.01"),
    )
    started_at = serializers.DateTimeField(required=False, allow_null=True)
    ended_at = serializers.DateTimeField(required=False, allow_null=True)
    production_queue = serializers.IntegerField(required=False, allow_null=True)
    production_job = serializers.IntegerField(required=False, allow_null=True)
    material_used = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        required=False,
        min_value=Decimal("0.00"),
        default=Decimal("0.00"),
    )
    notes = serializers.CharField(required=False, allow_blank=True)
    set_available_after = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        started_at = attrs.get("started_at")
        ended_at = attrs.get("ended_at")

        if started_at and ended_at and ended_at < started_at:
            raise serializers.ValidationError({
                "ended_at": "La fecha/hora de fin no puede ser anterior al inicio."
            })

        return attrs
