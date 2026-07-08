from rest_framework import serializers

from .models import CalendarEvent


class CalendarEventSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    event_type_label = serializers.CharField(source="get_event_type_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    area_label = serializers.CharField(source="get_area_display", read_only=True)
    source_label = serializers.CharField(source="get_source_display", read_only=True)
    recurrence_type_label = serializers.CharField(source="get_recurrence_type_display", read_only=True)
    priority_label = serializers.CharField(source="get_priority_display", read_only=True)
    is_recurring = serializers.BooleanField(read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)
    effective_status = serializers.CharField(read_only=True)

    class Meta:
        model = CalendarEvent
        fields = [
            "id",
            "company",
            "company_name",
            "title",
            "subtitle",
            "description",
            "event_type",
            "event_type_label",
            "status",
            "status_label",
            "effective_status",
            "area",
            "area_label",
            "source",
            "source_label",
            "source_id",
            "target_path",
            "start_date",
            "end_date",
            "start_time",
            "end_time",
            "amount",
            "priority",
            "priority_label",
            "recurrence_type",
            "recurrence_type_label",
            "recurrence_interval",
            "recurrence_until",
            "active",
            "is_recurring",
            "is_overdue",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "company",
            "created_by",
            "created_at",
            "updated_at",
        ]

    def validate_title(self, value):
        value = (value or "").strip()
        if not value:
            raise serializers.ValidationError("El título es obligatorio.")
        return value

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))
        start_time = attrs.get("start_time", getattr(self.instance, "start_time", None))
        end_time = attrs.get("end_time", getattr(self.instance, "end_time", None))
        recurrence_type = attrs.get(
            "recurrence_type",
            getattr(self.instance, "recurrence_type", CalendarEvent.RecurrenceType.NONE),
        )
        recurrence_interval = attrs.get(
            "recurrence_interval",
            getattr(self.instance, "recurrence_interval", 1),
        )
        recurrence_until = attrs.get(
            "recurrence_until",
            getattr(self.instance, "recurrence_until", None),
        )
        amount = attrs.get("amount", getattr(self.instance, "amount", 0))

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError({
                "end_date": "La fecha de fin no puede ser anterior a la fecha de inicio."
            })

        if start_time and end_time and (not end_date or end_date == start_date) and end_time <= start_time:
            raise serializers.ValidationError({
                "end_time": "La hora de fin debe ser posterior a la hora de inicio."
            })

        if recurrence_interval is not None and int(recurrence_interval) < 1:
            raise serializers.ValidationError({
                "recurrence_interval": "El intervalo de repetición debe ser mayor a cero."
            })

        if recurrence_type == CalendarEvent.RecurrenceType.NONE:
            attrs["recurrence_interval"] = 1
            attrs["recurrence_until"] = None

        if recurrence_until and start_date and recurrence_until < start_date:
            raise serializers.ValidationError({
                "recurrence_until": "La fecha final de repetición no puede ser anterior al inicio."
            })

        if amount is not None and amount < 0:
            raise serializers.ValidationError({
                "amount": "El monto no puede ser negativo."
            })

        return attrs


class CalendarOccurrenceSerializer(serializers.Serializer):
    id = serializers.CharField()
    event_id = serializers.IntegerField()

    title = serializers.CharField()
    subtitle = serializers.CharField(allow_blank=True)
    description = serializers.CharField(allow_blank=True)

    event_type = serializers.CharField()
    status = serializers.CharField()
    area = serializers.CharField()

    source = serializers.CharField()
    source_id = serializers.IntegerField(allow_null=True)
    target_path = serializers.CharField(allow_blank=True)

    date = serializers.DateField()
    start_time = serializers.TimeField(allow_null=True)
    end_time = serializers.TimeField(allow_null=True)

    amount = serializers.DecimalField(max_digits=14, decimal_places=2)
    priority = serializers.CharField()
    is_recurring = serializers.BooleanField()


class CalendarSummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    overdue = serializers.IntegerField()
    completed = serializers.IntegerField()
    pending = serializers.IntegerField()
    by_type = serializers.ListField()
    by_area = serializers.ListField()
