from django.db import models


FILE_STATUS = [
    ("draft", "Borrador"),
    ("tested", "Probado"),
    ("production", "Producción"),
    ("archived", "Archivado"),
]

class FileFolder(models.Model):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="file_folders"
    )

    parent = models.ForeignKey(
        "self",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="children"
    )

    name = models.CharField(max_length=150)

    description = models.TextField(blank=True)

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ("company", "parent", "name")

    def __str__(self):
        return self.name
    

class FileLibrary(models.Model):

    company = models.ForeignKey(
        "tenants.Company",
        on_delete=models.CASCADE,
        related_name="file_libraries"
    )

    folder = models.ForeignKey(
        "filesmanager.FileFolder",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="files"
    )

    client = models.ForeignKey(
        "clients.Client",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="files"
    )

    recommended_material = models.ForeignKey(
        "inventory.Inventory",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recommended_files"
    )

    name = models.CharField(max_length=200)

    description = models.TextField(blank=True)

    category = models.CharField(
        max_length=100,
        blank=True
    )

    tags = models.CharField(
        max_length=250,
        blank=True,
        help_text="Separar etiquetas con coma. Ej: cortante, souvenir, probado"
    )

    status = models.CharField(
        max_length=20,
        choices=FILE_STATUS,
        default="draft"
    )

    stl_file = models.FileField(
        upload_to="files/stl/",
        blank=True,
        null=True
    )

    project_file = models.FileField(
        upload_to="files/projects/",
        blank=True,
        null=True,
        help_text="Archivo editable: 3MF, Fusion, Blender, etc."
    )

    gcode_file = models.FileField(
        upload_to="files/gcode/",
        blank=True,
        null=True
    )

    preview_image = models.ImageField(
        upload_to="files/previews/",
        blank=True,
        null=True
    )

    printed_image = models.ImageField(
        upload_to="files/printed/",
        blank=True,
        null=True
    )

    estimated_weight_g = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    real_weight_g = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    estimated_time_h = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    real_time_h = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0
    )

    average_sale_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    average_cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    average_profit = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0
    )

    print_notes = models.TextField(
        blank=True,
        help_text="Configuración recomendada: soportes, brim, orientación, altura de capa, etc."
    )

    internal_notes = models.TextField(
        blank=True
    )

    times_printed = models.PositiveIntegerField(
        default=0
    )

    active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    def save(self, *args, **kwargs):
        self.average_profit = self.average_sale_price - self.average_cost
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name