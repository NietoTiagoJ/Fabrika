from rest_framework import serializers

from .models import (
    Notification,
    NotificationRule,
    NotificationRecipient,
)


class NotificationSerializer(serializers.ModelSerializer):

    class Meta:
        model = Notification
        fields = "__all__"
        read_only_fields = (
            "company",
            "created_at",
            "read_at",
            "archived_at",
        )


class NotificationRuleSerializer(serializers.ModelSerializer):

    class Meta:
        model = NotificationRule
        fields = "__all__"
        read_only_fields = (
            "company",
            "created_at",
            "updated_at",
        )


class NotificationRecipientSerializer(serializers.ModelSerializer):

    class Meta:
        model = NotificationRecipient
        fields = "__all__"
        read_only_fields = (
            "created_at",
        )