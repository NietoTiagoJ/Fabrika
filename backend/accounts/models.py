from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        null=True,
        blank=True
    )

    phone = models.CharField(
        max_length=30,
        blank=True
    )