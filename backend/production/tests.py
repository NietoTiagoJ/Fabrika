from types import SimpleNamespace

from django.test import SimpleTestCase

from production.serializers import ProductionQueueSerializer


class AttrNamespace(SimpleNamespace):
    def __getattr__(self, name):
        return None


class FakeQuerySet(list):
    def filter(self, **kwargs):
        if "result" in kwargs:
            return FakeQuerySet([
                item for item in self if getattr(item, "result", None) == kwargs["result"]
            ])

        if "status__in" in kwargs:
            allowed = set(kwargs["status__in"])
            return FakeQuerySet([
                item for item in self if getattr(item, "status", None) in allowed
            ])

        return FakeQuerySet(list(self))

    def exclude(self, **kwargs):
        if "status__in" in kwargs:
            allowed = set(kwargs["status__in"])
            return FakeQuerySet([
                item for item in self if getattr(item, "status", None) not in allowed
            ])

        return FakeQuerySet(list(self))

    def exists(self):
        return bool(self)


class ProductionQueueSerializerTests(SimpleTestCase):
    def test_can_close_requires_approved_quality_check(self):
        queue = AttrNamespace(
            status="quality_check",
            quality_checks=FakeQuerySet([SimpleNamespace(result="approved")]),
            jobs=FakeQuerySet([SimpleNamespace(status="finished")]),
            material_reservations=FakeQuerySet([SimpleNamespace(status="released")]),
        )

        serializer = ProductionQueueSerializer(queue)

        self.assertTrue(serializer.get_quality_approved(queue))
        self.assertFalse(serializer.get_has_open_jobs(queue))
        self.assertFalse(serializer.get_has_open_reservations(queue))
        self.assertTrue(serializer.get_can_close(queue))

    def test_can_close_is_false_without_approved_quality_check(self):
        queue = AttrNamespace(
            status="quality_check",
            quality_checks=FakeQuerySet([SimpleNamespace(result="pending")]),
            jobs=FakeQuerySet([SimpleNamespace(status="finished")]),
            material_reservations=FakeQuerySet([SimpleNamespace(status="released")]),
        )

        serializer = ProductionQueueSerializer(queue)

        self.assertFalse(serializer.get_quality_approved(queue))
        self.assertFalse(serializer.get_has_open_jobs(queue))
        self.assertFalse(serializer.get_has_open_reservations(queue))
        self.assertFalse(serializer.get_can_close(queue))
