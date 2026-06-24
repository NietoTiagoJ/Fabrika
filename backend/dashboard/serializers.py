from rest_framework import serializers


class DashboardSerializer(serializers.Serializer):
    sales = serializers.DictField()
    commercial = serializers.DictField()
    production = serializers.DictField()
    inventory = serializers.DictField()
    finance = serializers.DictField()
    calendar = serializers.DictField()
    quality = serializers.DictField()
    notifications = serializers.DictField()
    today_summary = serializers.DictField()
    recent_orders = serializers.ListField()
    recent_quotes = serializers.ListField()
    recent_jobs = serializers.ListField()