
from datetime import timedelta

from django.db import transaction, IntegrityError
from django.utils.timezone import now
from rest_framework import serializers
from django.utils import timezone
from .models import Booking, SeatReservation, DepartureSeatReservation
from .seat_utils import generate_seat_numbers
from fares.models import Fare


class BookingSerializer(serializers.ModelSerializer):
    selected_seats = serializers.SerializerMethodField()
    payment_status = serializers.SerializerMethodField()
    operator = serializers.SerializerMethodField()
    origin = serializers.SerializerMethodField()
    destination = serializers.SerializerMethodField()
    departure_time = serializers.SerializerMethodField()
    arrival_time = serializers.SerializerMethodField()
    travel_date = serializers.SerializerMethodField()
    arrival_date = serializers.SerializerMethodField()

    fare_per_seat = serializers.SerializerMethodField()
    total_amount = serializers.SerializerMethodField()

    seat_numbers = serializers.ListField(
        child=serializers.CharField(max_length=10),
        write_only=True,
        required=True
    )

    class Meta:
        model = Booking
        fields = [
            'id',
            'booking_reference',
            'schedule',
            'departure',
            'travel_date',
            'arrival_date',
            'passenger_name',
            'passenger_email',
            'passenger_phone',
            'seats_requested',
            'seat_numbers',
            'selected_seats',
            'operator',
            'origin',
            'destination',
            'departure_time',
            'arrival_time',
            'fare_per_seat',
            'total_amount',
            'status',
            'created_at',
            'payment_status',
        ]

        read_only_fields = [
            'id',
            'booking_reference',
            'status',
            'created_at',
            'travel_date',
            'arrival_date',
            'selected_seats',
            'operator',
            'origin',
            'destination',
            'departure_time',
            'arrival_time',
            'fare_per_seat',
            'total_amount',
        ]

    def get_payment_status(self, obj):
        payment = obj.payments.order_by('-created_at').first()
        return payment.status if payment else 'NOT PAID'

    def get_selected_seats(self, obj):
        if obj.departure_id:
            return list(
                obj.departure_seat_reservations.values_list(
                    'seat_number',
                    flat=True
                )
            )

        # Retain compatibility with older bookings.
        return list(
            obj.seat_reservations.values_list(
                'seat_number',
                flat=True
            )
        )

    def get_operator(self, obj):
        return obj.schedule.operator.name

    def get_origin(self, obj):
        return obj.schedule.route.origin

    def get_destination(self, obj):
        return obj.schedule.route.destination

    def get_departure_time(self, obj):
        return obj.schedule.departure_time.strftime("%H:%M")

    def get_arrival_time(self, obj):
        return obj.schedule.arrival_time.strftime("%H:%M")

    def get_travel_date(self, obj):
        if obj.departure_id:
            return obj.departure.travel_date.isoformat()
        return None

    def get_arrival_date(self, obj):
        if not obj.departure_id:
            return None

        travel_date = obj.departure.travel_date

        # An arrival time earlier than or equal to departure time
        # indicates an overnight journey.
        if obj.schedule.arrival_time <= obj.schedule.departure_time:
            travel_date += timedelta(days=1)

        return travel_date.isoformat()

    def get_fare_per_seat(self, obj):
        fare = Fare.objects.filter(
            route=obj.schedule.route,
            operator=obj.schedule.operator
        ).first()

        return str(fare.price_ksh) if fare else None

    def get_total_amount(self, obj):
        fare = Fare.objects.filter(
            route=obj.schedule.route,
            operator=obj.schedule.operator
        ).first()

        if fare is None:
            return None

        return str(fare.price_ksh * obj.seats_requested)

    def validate_departure_time(self, departure, schedule):
        now = timezone.localtime()
        current_date = now.date()
        current_time = now.replace(tzinfo=None).time()

        if departure.travel_date < current_date:
            raise serializers.ValidationError(
            'This departure date has already passed. Please select another departure time.'
        )

        if (
            departure.travel_date == current_date
            and schedule.departure_time <= current_time
        ):
            raise serializers.ValidationError(
            'This coach has already departed. Please select another departure time.'
        )
    def validate(self, attrs):
        schedule = attrs.get('schedule')
        departure = attrs.get('departure')
        seat_numbers = attrs.get('seat_numbers', [])
        seats_requested = attrs.get('seats_requested', 1)

        # New bookings must select a dated departure.
        if self.instance is None and departure is None:
            raise serializers.ValidationError({
                'departure': 'Please select a travel date and departure.'
            })

        if departure is not None:
            if schedule is None:
                raise serializers.ValidationError({
                    'schedule': 'A schedule is required.'
                })

            if departure.schedule_id != schedule.id:
                raise serializers.ValidationError({
                    'departure': 'This departure does not belong to the selected schedule.'
                })

            if not departure.is_active:
                raise serializers.ValidationError({
                    'departure': 'This departure is currently unavailable.'
                })
            self.validate_departure_time(departure, schedule)

        if len(seat_numbers) != seats_requested:
            raise serializers.ValidationError({
                'seat_numbers':
                    'The number of selected seats must match seats requested.'
            })

        if len(set(seat_numbers)) != len(seat_numbers):
            raise serializers.ValidationError({
                'seat_numbers': 'You cannot select the same seat twice.'
            })

        valid_seats = set(
            generate_seat_numbers(schedule.seat_capacity)
        )

        invalid_seats = [
            seat for seat in seat_numbers
            if seat not in valid_seats
        ]

        if invalid_seats:
            raise serializers.ValidationError({
                'seat_numbers': f'Invalid seats: {invalid_seats}'
            })

        if departure is not None:
            occupied_seats = set(
                DepartureSeatReservation.objects.filter(
                    departure=departure,
                    booking__status__in=['PENDING', 'CONFIRMED']
                ).values_list('seat_number', flat=True)
            )
        else:
            # Legacy validation for older records.
            occupied_seats = set(
                SeatReservation.objects.filter(
                    schedule=schedule
                ).values_list('seat_number', flat=True)
            )

        unavailable = [
            seat for seat in seat_numbers
            if seat in occupied_seats
        ]

        if unavailable:
            raise serializers.ValidationError({
                'seat_numbers':
                    f'These seats are no longer available: {unavailable}'
            })

        return attrs

    def create(self, validated_data):
        seat_numbers = validated_data.pop('seat_numbers')

        try:
            with transaction.atomic():
                departure = validated_data.get('departure')
                schedule = validated_data.get('schedule')

                if departure:
                    self.validate_departure_time(departure, schedule)

                booking = Booking.objects.create(**validated_data)

                DepartureSeatReservation.objects.bulk_create([
                    DepartureSeatReservation(
                        booking=booking,
                        departure=booking.departure,
                        seat_number=seat
                    )
                    for seat in seat_numbers
                ])

            return booking

        except IntegrityError:
            raise serializers.ValidationError({
                'seat_numbers': (
                    'One or more selected seats have already been reserved. '
                    'Please refresh availability and try again.'
                )
            })


class AdminBookingSerializer(serializers.ModelSerializer):

    username = serializers.CharField(
        source='user.username',
        read_only=True
    )

    operator = serializers.CharField(
        source='schedule.operator.name',
        read_only=True
    )

    route = serializers.SerializerMethodField()

    class Meta:
        model = Booking
        fields = [
            'id',
            'booking_reference',
            'username',
            'passenger_name',
            'passenger_email',
            'passenger_phone',
            'operator',
            'route',
            'schedule',
            'departure',
            'seats_requested',
            'status',
            'operator_confirmation_reference',
            'created_at',
        ]

        read_only_fields = [
            'id',
            'booking_reference',
            'username',
            'passenger_name',
            'passenger_email',
            'passenger_phone',
            'operator',
            'route',
            'schedule',
            'departure',
            'seats_requested',
            'created_at',
        ]

    def get_route(self, obj):
        route = obj.schedule.route
        return f'{route.origin} → {route.destination}'

class OperatorBookingActionSerializer(serializers.ModelSerializer):

    class Meta:
        model = Booking
        fields = [
            'status',
            'operator_confirmation_reference',
        ]

    def validate_status(self, value):
        if value not in ['CONFIRMED', 'REJECTED']:
            raise serializers.ValidationError(
                "Operators can only confirm or reject bookings."
            )

        if self.instance and self.instance.status != 'PENDING':
            raise serializers.ValidationError(
                "Only pending bookings can be updated by operators."
            )

        return value
