from django.contrib import admin

from .models import (
    ProductionQueue,
    ProductionJob,
    ProductionEvent,
    ProductionFailure,
    ProductionMaterialReservation,
    ProductionConsumption,
    QualityCheck,
)


class ProductionJobInline(admin.TabularInline):
    model = ProductionJob
    extra = 0
    fields = [
        "name",
        "job_type",
        "job_origin",
        "status",
        "priority",
        "printer",
        "assigned_to",
        "estimated_minutes",
        "actual_work_minutes",
    ]


class ProductionMaterialReservationInline(admin.TabularInline):
    model = ProductionMaterialReservation
    extra = 0
    fields = [
        "job",
        "inventory",
        "source",
        "estimated_quantity",
        "reserved_quantity",
        "consumed_quantity",
        "released_quantity",
        "status",
    ]
    readonly_fields = [
        "status",
    ]


class ProductionEventInline(admin.TabularInline):
    model = ProductionEvent
    extra = 0
    fields = [
        "job",
        "event_type",
        "description",
        "created_by",
        "created_at",
    ]
    readonly_fields = ["created_at"]


class QualityCheckInline(admin.TabularInline):
    model = QualityCheck
    extra = 0
    fields = [
        "job",
        "result",
        "requires_rework",
        "checked_by",
        "checked_at",
        "notes",
    ]
    readonly_fields = [
        "checked_at",
    ]


@admin.register(ProductionQueue)
class ProductionQueueAdmin(admin.ModelAdmin):
    list_display = [
        "code",
        "origin_type",
        "order",
        "product",
        "bom",
        "company",
        "status",
        "priority",
        "quantity_planned",
        "quantity_completed",
        "quantity_failed",
        "promised_date",
        "progress_percent",
        "is_overdue",
        "estimated_total_minutes",
        "actual_work_minutes",
        "total_real_cost",
        "created_at",
    ]

    list_filter = [
        "company",
        "origin_type",
        "status",
        "priority",
        "promised_date",
        "created_at",
    ]

    search_fields = [
        "code",
        "order__order_number",
        "order__client__first_name",
        "order__client__last_name",
        "order__client__business_name",
        "product__name",
        "product__sku",
        "bom__name",
        "notes",
        "internal_notes",
    ]

    readonly_fields = [
        "code",
        "progress_percent",
        "is_overdue",
        "quantity_pending",
        "estimated_total_minutes",
        "actual_work_minutes",
        "waiting_minutes",
        "paused_minutes",
        "blocked_minutes",
        "production_started_at",
        "finished_at",
        "estimated_material_cost",
        "real_material_cost",
        "failure_cost",
        "total_estimated_cost",
        "total_real_cost",
        "created_at",
        "updated_at",
    ]

    inlines = [
        ProductionJobInline,
        ProductionMaterialReservationInline,
        QualityCheckInline,
        ProductionEventInline,
    ]


@admin.register(ProductionJob)
class ProductionJobAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "queue",
        "order_item",
        "bom_item",
        "name",
        "job_type",
        "job_origin",
        "status",
        "priority",
        "printer",
        "assigned_to",
        "can_start",
        "estimated_minutes",
        "actual_work_minutes",
        "created_at",
    ]

    list_filter = [
        "job_type",
        "job_origin",
        "status",
        "priority",
        "printer",
        "assigned_to",
        "created_at",
    ]

    search_fields = [
        "queue__code",
        "queue__order__order_number",
        "order_item__name",
        "name",
        "description",
        "notes",
        "internal_notes",
    ]

    readonly_fields = [
        "can_start",
        "started_at",
        "finished_at",
        "paused_at",
        "blocked_at",
        "created_at",
        "updated_at",
    ]

    filter_horizontal = [
        "depends_on",
    ]


@admin.register(ProductionMaterialReservation)
class ProductionMaterialReservationAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "queue",
        "job",
        "inventory",
        "source",
        "estimated_quantity",
        "reserved_quantity",
        "consumed_quantity",
        "released_quantity",
        "remaining_reserved_quantity",
        "status",
        "created_at",
    ]

    list_filter = [
        "status",
        "source",
        "inventory",
        "created_at",
    ]

    search_fields = [
        "queue__code",
        "job__name",
        "inventory__name",
        "inventory__sku",
    ]

    readonly_fields = [
        "remaining_reserved_quantity",
        "created_at",
        "updated_at",
    ]


@admin.register(ProductionConsumption)
class ProductionConsumptionAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "queue",
        "job",
        "inventory",
        "quantity",
        "waste_quantity",
        "unit_cost_snapshot",
        "total_cost",
        "reason",
        "created_by",
        "created_at",
    ]

    list_filter = [
        "reason",
        "inventory",
        "created_at",
    ]

    search_fields = [
        "queue__code",
        "job__name",
        "inventory__name",
        "inventory__sku",
        "notes",
    ]

    readonly_fields = [
        "total_cost",
        "created_at",
    ]


@admin.register(ProductionFailure)
class ProductionFailureAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "queue",
        "job",
        "failure_category",
        "failure_reason",
        "progress_percent",
        "total_loss_cost",
        "requires_reprint",
        "requires_rework",
        "status",
        "created_at",
    ]

    list_filter = [
        "failure_category",
        "requires_reprint",
        "requires_rework",
        "status",
        "created_at",
    ]

    search_fields = [
        "queue__code",
        "queue__order__order_number",
        "job__name",
        "failure_reason",
        "description",
    ]

    readonly_fields = [
        "total_loss_cost",
        "created_at",
        "resolved_at",
    ]


@admin.register(QualityCheck)
class QualityCheckAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "queue",
        "job",
        "result",
        "requires_rework",
        "checked_by",
        "checked_at",
        "created_at",
    ]

    list_filter = [
        "result",
        "requires_rework",
        "checked_at",
        "created_at",
    ]

    search_fields = [
        "queue__code",
        "job__name",
        "notes",
    ]

    readonly_fields = [
        "checked_at",
        "created_at",
        "updated_at",
    ]


@admin.register(ProductionEvent)
class ProductionEventAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "queue",
        "job",
        "event_type",
        "created_by",
        "created_at",
    ]

    list_filter = [
        "event_type",
        "created_at",
    ]

    search_fields = [
        "queue__code",
        "queue__order__order_number",
        "job__name",
        "description",
    ]

    readonly_fields = [
        "created_at",
    ]