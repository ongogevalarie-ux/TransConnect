from rest_framework import serializers
from .models import Schedule, Departure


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


class DepartureSerializer(serializers.ModelSerializer):
    schedule_details = serializers.SerializerMethodField()

    class Meta:
        model = Departure
        fields = [
            'id',
            'schedule',
            'schedule_details',
            'travel_date',
            'is_active',
        ]
        read_only_fields = ['id', 'schedule_details']

    def get_schedule_details(self, obj):
        return {
            'route': (
                f"{obj.schedule.route.origin} - "
                f"{obj.schedule.route.destination}"
            ),
            'departure_time': obj.schedule.departure_time.strftime('%H:%M'),
            'arrival_time': obj.schedule.arrival_time.strftime('%H:%M'),
            'seat_capacity': obj.schedule.seat_capacity,
        }

    def validate(self, attrs):
        schedule = attrs.get(
            'schedule',
            getattr(self.instance, 'schedule', None)
        )
        travel_date = attrs.get(
            'travel_date',
            getattr(self.instance, 'travel_date', None)
        )

        if schedule and not schedule.route.is_active:
            raise serializers.ValidationError({
                'schedule': 'This schedule uses an inactive route.'
            })

        if self.instance is None and travel_date:
            from django.utils import timezone

            if travel_date < timezone.localdate():
                raise serializers.ValidationError({
                    'travel_date': 'A departure cannot be created for a past date.'
                })

        return attrs