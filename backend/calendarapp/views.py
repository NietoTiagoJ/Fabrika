from datetime import timedelta

from django.utils import timezone
from django.utils.dateparse import parse_date

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import CalendarEvent
from .serializers import (
    CalendarEventSerializer,
    CalendarOccurrenceSerializer,
)


class CalendarEventViewSet(viewsets.ModelViewSet):
    serializer_class = CalendarEventSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = CalendarEvent.objects.filter(
            company=self.request.user.company,
        )

        event_type = self.request.query_params.get("event_type")
        status = self.request.query_params.get("status")
        area = self.request.query_params.get("area")
        source = self.request.query_params.get("source")
        active = self.request.query_params.get("active")
        search = self.request.query_params.get("search")

        start_date = parse_date(self.request.query_params.get("start_date", ""))
        end_date = parse_date(self.request.query_params.get("end_date", ""))

        if event_type:
            queryset = queryset.filter(event_type=event_type)

        if status:
            queryset = queryset.filter(status=status)

        if area:
            queryset = queryset.filter(area=area)

        if source:
            queryset = queryset.filter(source=source)

        if active in ["true", "1"]:
            queryset = queryset.filter(active=True)

        if active in ["false", "0"]:
            queryset = queryset.filter(active=False)

        if start_date:
            queryset = queryset.filter(start_date__gte=start_date)

        if end_date:
            queryset = queryset.filter(start_date__lte=end_date)

        if search:
            queryset = queryset.filter(title__icontains=search)

        return queryset

    def perform_create(self, serializer):
        serializer.save(
            company=self.request.user.company,
            created_by=self.request.user,
        )

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        event = self.get_object()
        event.mark_completed()

        serializer = self.get_serializer(event)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        event = self.get_object()
        event.cancel()

        serializer = self.get_serializer(event)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        event = self.get_object()
        event.active = True
        event.status = CalendarEvent.Status.SCHEDULED
        event.cancelled_at = None
        event.save(update_fields=["active", "status", "cancelled_at", "updated_at"])

        serializer = self.get_serializer(event)
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="occurrences")
    def occurrences(self, request):
        today = timezone.localdate()

        start_date = parse_date(request.query_params.get("start_date", ""))
        end_date = parse_date(request.query_params.get("end_date", ""))

        if not start_date:
            start_date = today.replace(day=1)

        if not end_date:
            end_date = start_date + timedelta(days=45)

        # Evitamos rangos enormes por error de frontend
        if (end_date - start_date).days > 370:
            end_date = start_date + timedelta(days=370)

        queryset = CalendarEvent.objects.filter(
            company=request.user.company,
            active=True,
        )

        event_type = request.query_params.get("event_type")
        status = request.query_params.get("status")
        area = request.query_params.get("area")
        source = request.query_params.get("source")
        search = request.query_params.get("search")

        if event_type:
            queryset = queryset.filter(event_type=event_type)

        if status:
            queryset = queryset.filter(status=status)

        if area:
            queryset = queryset.filter(area=area)

        if source:
            queryset = queryset.filter(source=source)

        if search:
            queryset = queryset.filter(title__icontains=search)

        events = queryset.filter(start_date__lte=end_date)

        occurrences = []

        for event in events:
            occurrences.extend(
                self._build_occurrences_for_event(
                    event=event,
                    start_date=start_date,
                    end_date=end_date,
                )
            )

        occurrences = sorted(
            occurrences,
            key=lambda item: (
                item["date"],
                item["start_time"] or "99:99",
                item["title"],
            ),
        )

        serializer = CalendarOccurrenceSerializer(occurrences, many=True)
        return Response(serializer.data)

    def _build_occurrences_for_event(self, event, start_date, end_date):
        if event.recurrence_type == CalendarEvent.RecurrenceType.NONE:
            if start_date <= event.start_date <= end_date:
                return [self._serialize_occurrence(event, event.start_date)]

            return []

        recurrence_until = event.recurrence_until or end_date
        recurrence_until = min(recurrence_until, end_date)

        current_date = max(start_date, event.start_date)
        occurrences = []

        while current_date <= recurrence_until:
            if self._date_matches_recurrence(event, current_date):
                occurrences.append(
                    self._serialize_occurrence(event, current_date)
                )

            current_date += timedelta(days=1)

        return occurrences

    def _date_matches_recurrence(self, event, date):
        if date < event.start_date:
            return False

        interval = max(event.recurrence_interval, 1)

        if event.recurrence_type == CalendarEvent.RecurrenceType.DAILY:
            diff_days = (date - event.start_date).days
            return diff_days % interval == 0

        if event.recurrence_type == CalendarEvent.RecurrenceType.WEEKLY:
            if date.weekday() != event.start_date.weekday():
                return False

            diff_weeks = (date - event.start_date).days // 7
            return diff_weeks % interval == 0

        if event.recurrence_type == CalendarEvent.RecurrenceType.MONTHLY:
            if date.day != event.start_date.day:
                return False

            diff_months = (
                (date.year - event.start_date.year) * 12
                + (date.month - event.start_date.month)
            )

            return diff_months >= 0 and diff_months % interval == 0

        if event.recurrence_type == CalendarEvent.RecurrenceType.YEARLY:
            if date.month != event.start_date.month or date.day != event.start_date.day:
                return False

            diff_years = date.year - event.start_date.year
            return diff_years >= 0 and diff_years % interval == 0

        return False

    def _serialize_occurrence(self, event, occurrence_date):
        status = event.status

        if (
            status not in [
                CalendarEvent.Status.COMPLETED,
                CalendarEvent.Status.CANCELLED,
            ]
            and occurrence_date < timezone.localdate()
        ):
            status = CalendarEvent.Status.OVERDUE

        return {
            "id": f"{event.id}:{occurrence_date.isoformat()}",
            "event_id": event.id,
            "title": event.title,
            "subtitle": event.subtitle,
            "description": event.description,
            "event_type": event.event_type,
            "status": status,
            "area": event.area,
            "source": event.source,
            "source_id": event.source_id,
            "target_path": event.target_path,
            "date": occurrence_date,
            "start_time": event.start_time,
            "end_time": event.end_time,
            "amount": event.amount,
            "priority": event.priority,
            "is_recurring": event.is_recurring,
        }