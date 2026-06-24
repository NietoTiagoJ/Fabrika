from rest_framework import serializers

from .models import CalendarEvent


class CalendarEventSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    is_recurring = serializers.BooleanField(read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)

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
            "status",
            "area",
            "source",
            "source_id",
            "target_path",
            "start_date",
            "end_date",
            "start_time",
            "end_time",
            "amount",
            "priority",
            "recurrence_type",
            "recurrence_interval",
            "recurrence_until",
            "active",
            "is_recurring",
            "is_overdue",
            "created_by",
            "completed_at",
            "cancelled_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "company",
            "created_by",
            "completed_at",
            "cancelled_at",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        start_date = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end_date = attrs.get("end_date", getattr(self.instance, "end_date", None))

        recurrence_type = attrs.get(
            "recurrence_type",
            getattr(self.instance, "recurrence_type", CalendarEvent.RecurrenceType.NONE),
        )

        recurrence_interval = attrs.get(
            "recurrence_interval",
            getattr(self.instance, "recurrence_interval", 1),
        )

        if end_date and start_date and end_date < start_date:
            raise serializers.ValidationError({
                "end_date": "La fecha final no puede ser anterior a la fecha inicial."
            })

        if recurrence_interval <= 0:
            raise serializers.ValidationError({
                "recurrence_interval": "El intervalo de repetición debe ser mayor a cero."
            })

        if recurrence_type == CalendarEvent.RecurrenceType.NONE:
            attrs["recurrence_until"] = None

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