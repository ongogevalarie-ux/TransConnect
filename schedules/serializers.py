
from rest_framework import serializers
from .models import Schedule


class ScheduleSerializer(serializers.ModelSerializer):
    route_details = serializers.SerializerMethodField()

    class Meta:
        model = Schedule
        fields = [
            'id',
            'operator',
            'route',
            'route_details',
            'departure_time',
            'arrival_time',
            'seat_capacity',
        ]
        read_only_fields = ['id', 'operator', 'route_details']

    def get_route_details(self, obj):
        return {
            'origin': obj.route.origin,
            'destination': obj.route.destination,
            'distance_km': obj.route.distance_km,
        }

    def validate_route(self, value):
        if not value.is_active:
            raise serializers.ValidationError(
                "You cannot create a schedule for an inactive route."
            )
        return value

    def validate_seat_capacity(self, value):
        if value < 1:
            raise serializers.ValidationError(
                "Seat capacity must be at least 1."
            )
        return value
