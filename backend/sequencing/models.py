from django.db import models

from tenants.models import Company


class DocumentType(models.Model):
    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)
    active = models.BooleanField(default=True)

    class Meta:
        ordering = ["code"]

    def __str__(self):
        return f"{self.code} - {self.name}"


class Sequence(models.Model):
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="sequences"
    )
    document_type = models.ForeignKey(
        DocumentType,
        on_delete=models.CASCADE,
        related_name="sequences"
    )
    prefix = models.CharField(max_length=10)
    next_number = models.PositiveIntegerField(default=1)
    padding = models.PositiveIntegerField(default=6)
    active = models.BooleanField(default=True)

    class Meta:
        unique_together = ("company", "document_type")
        ordering = ["document_type__code"]

    def __str__(self):
        return self.preview_code()

    def preview_code(self):
        return f"{self.prefix}-{str(self.next_number).zfill(self.padding)}"