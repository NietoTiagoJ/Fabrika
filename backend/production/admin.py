from django.contrib import admin

from .models import (
    ProductionQueue,
    ProductionJob,
    ProductionEvent,
    ProductionFailure,
    ProductionMaterialReservation,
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


@admin.register(ProductionQueue)
class ProductionQueueAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "order",
        "company",
        "status",
        "priority",
        "promised_date",
        "progress_percent",
        "is_overdue",
        "estimated_total_minutes",
        "actual_work_minutes",
        "created_at",
    ]

    list_filter = [
        "company",
        "status",
        "priority",
        "promised_date",
        "created_at",
    ]

    search_fields = [
        "order__order_number",
        "order__client__name",
        "notes",
        "internal_notes",
    ]

    readonly_fields = [
        "progress_percent",
        "is_overdue",
        "estimated_total_minutes",
        "actual_work_minutes",
        "waiting_minutes",
        "paused_minutes",
        "blocked_minutes",
        "production_started_at",
        "finished_at",
        "created_at",
        "updated_at",
    ]

    inlines = [
        ProductionJobInline,
        ProductionEventInline,
    ]


@admin.register(ProductionJob)
class ProductionJobAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "queue",
        "order_item",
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
        "queue__order__order_number",
        "job__name",
        "description",
    ]

    readonly_fields = [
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
        "created_at",
    ]

    list_filter = [
        "failure_category",
        "requires_reprint",
        "requires_rework",
        "created_at",
    ]

    search_fields = [
        "queue__order__order_number",
        "job__name",
        "failure_reason",
        "description",
    ]

    readonly_fields = [
        "total_loss_cost",
        "created_at",
    ]


@admin.register(ProductionMaterialReservation)
class ProductionMaterialReservationAdmin(admin.ModelAdmin):
    list_display = [
        "id",
        "job",
        "inventory",
        "reserved_quantity",
        "consumed_quantity",
        "released_quantity",
        "remaining_reserved_quantity",
        "status",
        "created_at",
    ]

    list_filter = [
        "status",
        "inventory",
        "created_at",
    ]

    search_fields = [
        "job__name",
        "inventory__name",
        "inventory__sku",
    ]

    readonly_fields = [
        "remaining_reserved_quantity",
        "created_at",
        "updated_at",
    ]