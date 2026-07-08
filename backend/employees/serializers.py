from decimal import Decimal

from rest_framework import serializers

from .models import Employee, EmployeeEvent


class EmployeeEventSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.display_name", read_only=True)
    event_type_label = serializers.CharField(read_only=True)
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = EmployeeEvent
        fields = [
            "id",
            "company",
            "employee",
            "employee_name",
            "event_type",
            "event_type_label",
            "title",
            "description",
            "event_date",
            "created_by",
            "created_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "company",
            "employee",
            "created_by",
            "created_at",
            "updated_at",
        ]

    def get_created_by_name(self, obj):
        if not obj.created_by:
            return ""

        full_name = getattr(obj.created_by, "get_full_name", lambda: "")()
        return full_name or getattr(obj.created_by, "email", "") or str(obj.created_by)


class EmployeeSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    display_name = serializers.CharField(read_only=True)
    status_label = serializers.CharField(read_only=True)
    area_label = serializers.CharField(read_only=True)
    contract_type_label = serializers.CharField(read_only=True)
    is_active_employee = serializers.BooleanField(read_only=True)
    is_available_for_work = serializers.BooleanField(read_only=True)
    monthly_cost = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )
    recent_events = serializers.SerializerMethodField()

    class Meta:
        model = Employee
        fields = [
            "id",
            "company",
            "company_name",
            "employee_number",
            "first_name",
            "last_name",
            "display_name",
            "document_number",
            "phone",
            "email",
            "position",
            "area",
            "area_label",
            "status",
            "status_label",
            "contract_type",
            "contract_type_label",
            "hire_date",
            "termination_date",
            "base_salary",
            "hourly_cost",
            "monthly_cost",
            "emergency_contact_name",
            "emergency_contact_phone",
            "notes",
            "active",
            "is_active_employee",
            "is_available_for_work",
            "recent_events",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "company",
            "employee_number",
            "created_by",
            "created_at",
            "updated_at",
        ]

    def get_recent_events(self, obj):
        events = obj.events.all().order_by("-event_date", "-created_at")[:3]
        return EmployeeEventSerializer(events, many=True).data

    def validate(self, attrs):
        status = attrs.get("status", getattr(self.instance, "status", Employee.Status.ACTIVE))
        active = attrs.get("active", getattr(self.instance, "active", True))

        hire_date = attrs.get("hire_date", getattr(self.instance, "hire_date", None))
        termination_date = attrs.get(
            "termination_date",
            getattr(self.instance, "termination_date", None),
        )

        base_salary = attrs.get(
            "base_salary",
            getattr(self.instance, "base_salary", Decimal("0.00")),
        )

        hourly_cost = attrs.get(
            "hourly_cost",
            getattr(self.instance, "hourly_cost", Decimal("0.00")),
        )

        if termination_date and hire_date and termination_date < hire_date:
            raise serializers.ValidationError({
                "termination_date": "La fecha de egreso no puede ser anterior a la fecha de ingreso."
            })

        if base_salary is not None and base_salary < 0:
            raise serializers.ValidationError({
                "base_salary": "El sueldo base no puede ser negativo."
            })

        if hourly_cost is not None and hourly_cost < 0:
            raise serializers.ValidationError({
                "hourly_cost": "El costo por hora no puede ser negativo."
            })

        if "active" in attrs and active is False and status in [
            Employee.Status.ACTIVE,
            Employee.Status.ON_LEAVE,
        ]:
            attrs["status"] = Employee.Status.INACTIVE
            status = Employee.Status.INACTIVE

        if "active" in attrs and active is True and status in [
            Employee.Status.INACTIVE,
            Employee.Status.FIRED,
            Employee.Status.RESIGNED,
        ]:
            attrs["status"] = Employee.Status.ACTIVE
            status = Employee.Status.ACTIVE

        if status in [Employee.Status.ACTIVE, Employee.Status.ON_LEAVE]:
            attrs["active"] = True

        if status in [
            Employee.Status.INACTIVE,
            Employee.Status.FIRED,
            Employee.Status.RESIGNED,
        ]:
            attrs["active"] = False

        return attrs


class EmployeeProfileSerializer(EmployeeSerializer):
    events = serializers.SerializerMethodField()
    profile_summary = serializers.SerializerMethodField()

    class Meta(EmployeeSerializer.Meta):
        fields = EmployeeSerializer.Meta.fields + [
            "events",
            "profile_summary",
        ]

    def get_events(self, obj):
        events = obj.events.all().order_by("-event_date", "-created_at")[:20]
        return EmployeeEventSerializer(events, many=True).data

    def get_profile_summary(self, obj):
        return {
            "total_events": obj.events.count(),
            "monthly_cost": obj.monthly_cost,
            "hourly_cost": obj.hourly_cost or Decimal("0.00"),
            "is_currently_active": obj.is_active_employee,
            "is_available_for_work": obj.is_available_for_work,
        }


class EmployeeSummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    active = serializers.IntegerField()
    inactive = serializers.IntegerField()
    on_leave = serializers.IntegerField()
    fired = serializers.IntegerField()
    resigned = serializers.IntegerField()
    monthly_payroll = serializers.DecimalField(max_digits=14, decimal_places=2)
    hourly_cost_total = serializers.DecimalField(max_digits=14, decimal_places=2)
    average_salary = serializers.DecimalField(max_digits=14, decimal_places=2)
    by_area = serializers.ListField()
    by_status = serializers.ListField()


class EmployeeOptionsSerializer(serializers.Serializer):
    statuses = serializers.ListField()
    areas = serializers.ListField()
    contract_types = serializers.ListField()
    event_types = serializers.ListField()
