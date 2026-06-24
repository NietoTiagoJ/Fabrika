from django.contrib import admin

from .models import (
    Notification,
    NotificationRule,
    NotificationRecipient,
)


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "company",
        "title",
        "notification_type",
        "status",
        "source",
        "created_at",
    )

    list_filter = (
        "notification_type",
        "status",
        "source",
    )

    search_fields = (
        "title",
        "message",
    )


@admin.register(NotificationRule)
class NotificationRuleAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "company",
        "name",
        "trigger_type",
        "active",
    )

    list_filter = (
        "trigger_type",
        "active",
    )


@admin.register(NotificationRecipient)
class NotificationRecipientAdmin(admin.ModelAdmin):

    list_display = (
        "id",
        "rule",
        "user",
        "receive_in_app",
        "receive_email",
        "receive_whatsapp",
    )