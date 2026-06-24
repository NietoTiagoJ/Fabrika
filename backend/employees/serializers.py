from rest_framework import serializers

from .models import Employee


class EmployeeSerializer(serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    display_name = serializers.CharField(read_only=True)
    is_active_employee = serializers.BooleanField(read_only=True)
    monthly_cost = serializers.DecimalField(
        max_digits=14,
        decimal_places=2,
        read_only=True,
    )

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
            "status",
            "contract_type",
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

    def validate(self, attrs):
        status = attrs.get("status", getattr(self.instance, "status", None))
        hire_date = attrs.get("hire_date", getattr(self.instance, "hire_date", None))
        termination_date = attrs.get(
            "termination_date",
            getattr(self.instance, "termination_date", None),
        )

        base_salary = attrs.get(
            "base_salary",
            getattr(self.instance, "base_salary", 0),
        )

        hourly_cost = attrs.get(
            "hourly_cost",
            getattr(self.instance, "hourly_cost", 0),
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

        if status in [
            Employee.Status.FIRED,
            Employee.Status.RESIGNED,
            Employee.Status.INACTIVE,
        ]:
            attrs["active"] = False

        return attrs


class EmployeeSummarySerializer(serializers.Serializer):
    total = serializers.IntegerField()
    active = serializers.IntegerField()
    inactive = serializers.IntegerField()
    on_leave = serializers.IntegerField()
    monthly_payroll = serializers.DecimalField(max_digits=14, decimal_places=2)
    hourly_cost_total = serializers.DecimalField(max_digits=14, decimal_places=2)
    by_area = serializers.ListField()
    by_status = serializers.ListField()