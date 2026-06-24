from rest_framework import serializers

from .models import (
    ProductionQueue,
    ProductionJob,
    ProductionEvent,
    ProductionFailure,
    ProductionMaterialReservation,
)

class ProductionEventSerializer(serializers.ModelSerializer):

    class Meta:
        model = ProductionEvent
        fields = "__all__"
        read_only_fields = [
            "created_at",
        ]

class ProductionFailureSerializer(serializers.ModelSerializer):

    class Meta:
        model = ProductionFailure
        fields = "__all__"
        read_only_fields = [
            "total_loss_cost",
            "created_at",
        ]

class ProductionMaterialReservationSerializer(serializers.ModelSerializer):

    class Meta:
        model = ProductionMaterialReservation
        fields = "__all__"
        read_only_fields = [
            "created_at",
        ]

class ProductionJobSerializer(serializers.ModelSerializer): 

    events = ProductionEventSerializer(many=True, read_only=True)
    failures = ProductionFailureSerializer(many=True, read_only=True)
    material_reservations = ProductionMaterialReservationSerializer(many=True, read_only=True)

    class Meta:
        model = ProductionJob
        fields = "__all__"
        read_only_fields = [
            "created_at",


        ]

class ProductionQueueSerializer(serializers.ModelSerializer):

    jobs = ProductionJobSerializer(many=True, read_only=True)

    class Meta:
        model = ProductionQueue
        fields = "__all__"
        read_only_fields = [
            "created_at",
        ]
