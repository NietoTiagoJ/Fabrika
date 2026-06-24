from django.db import transaction

from .models import DocumentType, Sequence


DEFAULT_DOCUMENT_TYPES = {
    "QUOTE": ("Cotización / Presupuesto", "COT"),
    "ORDER": ("Pedido", "PED"),
    "WORK_ORDER": ("Orden de trabajo", "OTR"),
    "CLIENT": ("Cliente", "CLI"),
    "MATERIAL": ("Material", "MAT"),
    "FILE": ("Archivo", "ARC"),
}


def get_or_create_sequence(company, document_type_code: str):
    name, prefix = DEFAULT_DOCUMENT_TYPES.get(
        document_type_code,
        (document_type_code.title(), document_type_code[:3].upper())
    )

    document_type, _ = DocumentType.objects.get_or_create(
        code=document_type_code,
        defaults={
            "name": name,
            "description": "",
            "active": True,
        }
    )

    sequence, _ = Sequence.objects.get_or_create(
        company=company,
        document_type=document_type,
        defaults={
            "prefix": prefix,
            "next_number": 1,
            "padding": 6,
            "active": True,
        }
    )

    return sequence


@transaction.atomic
def generate_code(company, document_type_code: str) -> str:
    sequence = (
        Sequence.objects
        .select_for_update()
        .filter(
            company=company,
            document_type__code=document_type_code,
            active=True
        )
        .first()
    )

    if sequence is None:
        sequence = get_or_create_sequence(company, document_type_code)

        sequence = (
            Sequence.objects
            .select_for_update()
            .get(pk=sequence.pk)
        )

    code = sequence.preview_code()

    sequence.next_number += 1
    sequence.save(update_fields=["next_number"])

    return code


def preview_code(company, document_type_code: str) -> str:
    sequence = get_or_create_sequence(company, document_type_code)
    return sequence.preview_code()