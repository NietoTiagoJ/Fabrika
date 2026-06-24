from django.utils import timezone

from rest_framework import viewsets
from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .engine import NotificationEngine
from drf_spectacular.utils import extend_schema
from rest_framework import serializers

from .models import (
    Notification,
    NotificationRule,
    NotificationRecipient,
)

from .serializers import (
    NotificationSerializer,
    NotificationRuleSerializer,
    NotificationRecipientSerializer,
)

class RunNotificationEngineResponseSerializer(serializers.Serializer):
    success = serializers.BooleanField()
    created = serializers.IntegerField()
    details = serializers.DictField()

class CompanyQuerysetMixin:

    permission_classes = [IsAuthenticated]

    def get_company(self):
        return self.request.user.company

    def perform_create(self, serializer):
        serializer.save(
            company=self.get_company()
        )


class NotificationViewSet(
    CompanyQuerysetMixin,
    viewsets.ModelViewSet
):

    serializer_class = NotificationSerializer

    def get_queryset(self):
        return Notification.objects.filter(
            company=self.get_company()
        )


class NotificationRuleViewSet(
    CompanyQuerysetMixin,
    viewsets.ModelViewSet
):

    serializer_class = NotificationRuleSerializer

    def get_queryset(self):
        return NotificationRule.objects.filter(
            company=self.get_company()
        )


class NotificationRecipientViewSet(
    viewsets.ModelViewSet
):

    permission_classes = [IsAuthenticated]

    serializer_class = NotificationRecipientSerializer

    def get_queryset(self):
        return NotificationRecipient.objects.filter(
            rule__company=self.request.user.company
        )


class MarkNotificationReadView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request, pk):

        notification = Notification.objects.get(
            pk=pk,
            company=request.user.company,
        )

        notification.status = "read"
        notification.read_at = timezone.now()
        notification.save()

        return Response({
            "success": True
        })


class NotificationSummaryView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        company = request.user.company

        unread = Notification.objects.filter(
            company=company,
            status="unread",
        ).count()

        warning = Notification.objects.filter(
            company=company,
            notification_type="warning",
            status="unread",
        ).count()

        danger = Notification.objects.filter(
            company=company,
            notification_type="danger",
            status="unread",
        ).count()

        return Response({
            "unread": unread,
            "warning": warning,
            "danger": danger,
        })
    

class RunNotificationEngineView(APIView):

    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=None,
        responses=RunNotificationEngineResponseSerializer,
    )
    def post(self, request):

        engine = NotificationEngine(
            company=request.user.company
        )

        result = engine.run()

        total_created = sum(result.values())

        return Response({
            "success": True,
            "created": total_created,
            "details": result,
        })