from django.db import models, transaction


class DocumentSequence(models.Model):
    code = models.CharField(
        max_length=20,
        unique=True
    )

    prefix = models.CharField(
        max_length=20
    )

    last_number = models.PositiveIntegerField(
        default=0
    )

    description = models.CharField(
        max_length=120,
        blank=True
    )

    active = models.BooleanField(
        default=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        verbose_name = "Document sequence"
        verbose_name_plural = "Document sequences"
        ordering = ("code",)

    def __str__(self):
        return f"{self.code} - {self.prefix}-{self.last_number:06d}"


def generate_document_number(code):
    with transaction.atomic():
        sequence, created = (
            DocumentSequence.objects
            .select_for_update()
            .get_or_create(
                code=code,
                defaults={
                    "prefix": code,
                    "last_number": 0,
                    "description": code,
                    "active": True,
                }
            )
        )

        if not sequence.active:
            raise ValueError(
                f"La secuencia documental '{code}' está desactivada."
            )

        sequence.last_number += 1

        sequence.save(
            update_fields=[
                "last_number",
                "updated_at",
            ]
        )

        return f"{sequence.prefix}-{sequence.last_number:06d}"