import calendar as py_calendar
from datetime import date, timedelta
from decimal import Decimal

from django.db.models import Count, Q
from django.utils import timezone

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import CalendarEvent
from .serializers import CalendarEventSerializer, CalendarOccurrenceSerializer


class CalendarEventViewSet(viewsets.ModelViewSet):
    serializer_class = CalendarEventSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_superuser:
            queryset = CalendarEvent.objects.select_related("company", "created_by").all()
        else:
            queryset = CalendarEvent.objects.select_related("company", "created_by").filter(
                company=user.company,
            )

        event_type = self.request.query_params.get("event_type")
        status = self.request.query_params.get("status")
        area = self.request.query_params.get("area")
        source = self.request.query_params.get("source")
        active = self.request.query_params.get("active")
        search = self.request.query_params.get("search")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")

        if active in ["true", "1"]:
            queryset = queryset.filter(active=True)
        elif active in ["false", "0"]:
            queryset = queryset.filter(active=False)
        elif active != "all":
            queryset = queryset.filter(active=True)

        if event_type:
            queryset = queryset.filter(event_type=event_type)

        if status:
            queryset = queryset.filter(status=status)

        if area:
            queryset = queryset.filter(area=area)

        if source:
            queryset = queryset.filter(source=source)

        if search:
            queryset = queryset.filter(
                Q(title__icontains=search)
                | Q(subtitle__icontains=search)
                | Q(description__icontains=search)
                | Q(target_path__icontains=search)
            )

        if start_date and end_date:
            queryset = queryset.filter(
                Q(start_date__range=[start_date, end_date])
                | Q(end_date__range=[start_date, end_date])
                | Q(start_date__lte=start_date, end_date__gte=end_date)
                | Q(recurrence_type__in=[
                    CalendarEvent.RecurrenceType.DAILY,
                    CalendarEvent.RecurrenceType.WEEKLY,
                    CalendarEvent.RecurrenceType.MONTHLY,
                    CalendarEvent.RecurrenceType.YEARLY,
                ])
            )
        elif start_date:
            queryset = queryset.filter(start_date__gte=start_date)
        elif end_date:
            queryset = queryset.filter(start_date__lte=end_date)

        return queryset.distinct()

    def perform_create(self, serializer):
        serializer.save(
            company=self.request.user.company,
            created_by=self.request.user,
        )

    @action(detail=False, methods=["get"])
    def options(self, request):
        return Response({
            "event_types": self._choices_to_dict(CalendarEvent.EventType.choices),
            "statuses": self._choices_to_dict(CalendarEvent.Status.choices),
            "sources": self._choices_to_dict(CalendarEvent.Source.choices),
            "areas": self._choices_to_dict(CalendarEvent.Area.choices),
            "recurrence_types": self._choices_to_dict(CalendarEvent.RecurrenceType.choices),
            "priorities": self._choices_to_dict(CalendarEvent.Priority.choices),
        })

    @action(detail=False, methods=["get"])
    def summary(self, request):
        queryset = self.get_queryset()
        today = timezone.localdate()

        total = queryset.count()
        completed = queryset.filter(status=CalendarEvent.Status.COMPLETED).count()
        pending = queryset.filter(
            status__in=[CalendarEvent.Status.SCHEDULED, CalendarEvent.Status.PENDING],
        ).count()
        overdue = queryset.filter(
            active=True,
            start_date__lt=today,
        ).exclude(
            status__in=[CalendarEvent.Status.COMPLETED, CalendarEvent.Status.CANCELLED],
        ).count()

        by_type = list(
            queryset.values("event_type")
            .annotate(count=Count("id"))
            .order_by("event_type")
        )

        by_area = list(
            queryset.values("area")
            .annotate(count=Count("id"))
            .order_by("area")
        )

        return Response({
            "total": total,
            "completed": completed,
            "pending": pending,
            "overdue": overdue,
            "by_type": by_type,
            "by_area": by_area,
        })

    @action(detail=False, methods=["get"])
    def occurrences(self, request):
        start_date = self._parse_date(
            request.query_params.get("start_date"),
            timezone.localdate().replace(day=1),
        )
        end_date = self._parse_date(
            request.query_params.get("end_date"),
            start_date + timedelta(days=41),
        )

        queryset = self.get_queryset().filter(active=True).exclude(
            status=CalendarEvent.Status.CANCELLED,
        )

        occurrences = []

        for event in queryset:
            occurrences.extend(
                self._build_event_occurrences(
                    event=event,
                    range_start=start_date,
                    range_end=end_date,
                )
            )

        occurrences = sorted(
            occurrences,
            key=lambda item: (
                item["date"],
                item["start_time"] or "99:99:99",
                item["priority"],
            ),
        )

        serializer = CalendarOccurrenceSerializer(occurrences, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        event = self.get_object()
        event.status = CalendarEvent.Status.COMPLETED
        event.save(update_fields=["status", "updated_at"])

        serializer = self.get_serializer(event)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        event = self.get_object()
        event.status = CalendarEvent.Status.CANCELLED
        event.active = False
        event.save(update_fields=["status", "active", "updated_at"])

        serializer = self.get_serializer(event)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        event = self.get_object()
        event.active = True

        if event.status == CalendarEvent.Status.CANCELLED:
            event.status = CalendarEvent.Status.SCHEDULED

        event.save(update_fields=["active", "status", "updated_at"])

        serializer = self.get_serializer(event)
        return Response(serializer.data)

    @action(detail=True, methods=["post"])
    def mark_pending(self, request, pk=None):
        event = self.get_object()
        event.status = CalendarEvent.Status.PENDING
        event.active = True
        event.save(update_fields=["status", "active", "updated_at"])

        serializer = self.get_serializer(event)
        return Response(serializer.data)

    def _build_event_occurrences(self, event, range_start, range_end):
        if event.recurrence_type == CalendarEvent.RecurrenceType.NONE:
            return self._build_non_recurring_occurrences(event, range_start, range_end)

        return self._build_recurring_occurrences(event, range_start, range_end)

    def _build_non_recurring_occurrences(self, event, range_start, range_end):
        occurrences = []
        start = event.start_date
        end = event.end_date or event.start_date
        current = start

        while current <= end:
            if range_start <= current <= range_end:
                occurrences.append(self._occurrence_payload(event, current))
            current += timedelta(days=1)

        return occurrences

    def _build_recurring_occurrences(self, event, range_start, range_end):
        occurrences = []
        current = event.start_date
        limit = min(event.recurrence_until or range_end, range_end)
        interval = max(event.recurrence_interval or 1, 1)
        safe_counter = 0

        while current <= limit and safe_counter < 500:
            if current >= range_start:
                occurrences.append(self._occurrence_payload(event, current))

            current = self._next_recurrence_date(current, event.recurrence_type, interval)
            safe_counter += 1

        return occurrences

    def _next_recurrence_date(self, current, recurrence_type, interval):
        if recurrence_type == CalendarEvent.RecurrenceType.DAILY:
            return current + timedelta(days=interval)

        if recurrence_type == CalendarEvent.RecurrenceType.WEEKLY:
            return current + timedelta(weeks=interval)

        if recurrence_type == CalendarEvent.RecurrenceType.MONTHLY:
            return self._add_months(current, interval)

        if recurrence_type == CalendarEvent.RecurrenceType.YEARLY:
            return self._add_months(current, interval * 12)

        return current + timedelta(days=interval)

    def _occurrence_payload(self, event, occurrence_date):
        return {
            "id": f"{event.id}-{occurrence_date.isoformat()}",
            "event_id": event.id,
            "title": event.title,
            "subtitle": event.subtitle,
            "description": event.description,
            "event_type": event.event_type,
            "status": self._occurrence_status(event, occurrence_date),
            "area": event.area,
            "source": event.source,
            "source_id": event.source_id,
            "target_path": event.target_path,
            "date": occurrence_date,
            "start_time": event.start_time,
            "end_time": event.end_time,
            "amount": event.amount or Decimal("0.00"),
            "priority": event.priority,
            "is_recurring": event.is_recurring,
        }

    def _occurrence_status(self, event, occurrence_date):
        if event.status in [CalendarEvent.Status.COMPLETED, CalendarEvent.Status.CANCELLED]:
            return event.status

        if occurrence_date < timezone.localdate():
            return CalendarEvent.Status.OVERDUE

        return event.status

    def _parse_date(self, value, fallback):
        if not value:
            return fallback

        try:
            year, month, day = value.split("-")
            return date(int(year), int(month), int(day))
        except Exception:
            return fallback

    def _add_months(self, value, months):
        month = value.month - 1 + months
        year = value.year + month // 12
        month = month % 12 + 1
        day = min(value.day, py_calendar.monthrange(year, month)[1])
        return date(year, month, day)

    def _choices_to_dict(self, choices):
        return [
            {
                "value": value,
                "label": label,
            }
            for value, label in choices
        ]
