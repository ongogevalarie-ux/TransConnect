from django.db.models import Prefetch
from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from payments.models import Payment
from schedules.models import Schedule, Departure
from .models import ( Booking, SeatReservation, DepartureSeatReservation,)
from .seat_utils import generate_seat_numbers
from django.db import transaction
from rest_framework.permissions import BasePermission
from accounts.models import OperatorStaff
from .serializers import ( BookingSerializer, AdminBookingSerializer, OperatorBookingActionSerializer)


class BookingListCreateView(generics.ListCreateAPIView):

    serializer_class = BookingSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Booking.objects.filter(
            user=self.request.user
        ).select_related(
            'schedule',
            'schedule__operator',
            'schedule__route',
            'departure',
        ).prefetch_related(
            'seat_reservations',
            'departure_seat_reservations',
            Prefetch(
                'payments',
                queryset=Payment.objects.order_by('-created_at')
            )
        )

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class BookingDetailView(generics.RetrieveAPIView):

    serializer_class = BookingSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Booking.objects.filter(
            user=self.request.user
        ).select_related(
            'schedule',
            'schedule__operator',
            'schedule__route',
            'departure',
        ).prefetch_related(
            'seat_reservations',
            'departure_seat_reservations',
            Prefetch(
                'payments',
                queryset=Payment.objects.order_by('-created_at')
            )
        )


class AdminBookingListView(generics.ListAPIView):

    serializer_class = AdminBookingSerializer
    permission_classes = [permissions.IsAdminUser]

    def get_queryset(self):
        return Booking.objects.select_related(
            'user',
            'schedule',
            'schedule__operator',
            'schedule__route',
            'departure',
        ).order_by('-created_at')


class AdminBookingDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = AdminBookingSerializer
    permission_classes = [permissions.IsAdminUser]

    def get_queryset(self):
        return Booking.objects.select_related(
            'user',
            'schedule',
            'schedule__operator',
            'schedule__route',
            'departure',
        )

    def perform_update(self, serializer):
        booking = serializer.save()

        if booking.status in ['REJECTED', 'CANCELLED']:
            # Release seats from the dated departure.
            booking.departure_seat_reservations.all().delete()

            # Retain support for older schedule-based bookings.
            booking.seat_reservations.all().delete()


class ScheduleSeatAvailabilityView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, schedule_id):

        schedule = get_object_or_404(
            Schedule,
            id=schedule_id
        )

        occupied_seats = set(
            SeatReservation.objects.filter(
                schedule=schedule,
                booking__status__in=[
                    'PENDING',
                    'CONFIRMED'
                ]
            ).values_list('seat_number', flat=True)
        )

        all_seats = generate_seat_numbers(
            schedule.seat_capacity
        )

        seats = [
            {
                'seat_number': seat,
                'status': (
                    'OCCUPIED'
                    if seat in occupied_seats
                    else 'AVAILABLE'
                )
            }
            for seat in all_seats
        ]

        return Response({
            'schedule_id': schedule.id,
            'seat_capacity': schedule.seat_capacity,
            'available_count': len(all_seats) - len(occupied_seats),
            'occupied_count': len(occupied_seats),
            'seats': seats
        })


class DepartureSeatAvailabilityView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, departure_id):

        departure = get_object_or_404(
            Departure.objects.select_related('schedule'),
            id=departure_id
        )

        schedule = departure.schedule

        occupied_seats = set(
            DepartureSeatReservation.objects.filter(
                departure=departure,
                booking__status__in=[
                    'PENDING',
                    'CONFIRMED'
                ]
            ).values_list('seat_number', flat=True)
        )

        all_seats = generate_seat_numbers(
            schedule.seat_capacity
        )

        seats = [
            {
                'seat_number': seat,
                'status': (
                    'OCCUPIED'
                    if seat in occupied_seats
                    else 'AVAILABLE'
                )
            }
            for seat in all_seats
        ]

        available_count = len(all_seats) - len(occupied_seats)

        return Response({
            'departure_id': departure.id,
            'schedule_id': schedule.id,
            'travel_date': departure.travel_date.isoformat(),
            'is_active': departure.is_active,
            'seat_capacity': schedule.seat_capacity,
            'available_count': available_count,
            'occupied_count': len(occupied_seats),
            'seats': seats
        })
class CanManageOperatorBookings(BasePermission):

    allowed_roles = [
        'COMPANY_ADMIN',
        'OPERATIONS_MANAGER',
        'BOOKING_OFFICER',
    ]

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        staff = OperatorStaff.objects.select_related(
            'operator'
        ).filter(
            user=request.user
        ).first()

        if not staff:
            return False

        return (
            staff.operator.status == 'active'
            and staff.role in self.allowed_roles
        )


class OperatorBookingListView(generics.ListAPIView):

    serializer_class = BookingSerializer
    permission_classes = [
        permissions.IsAuthenticated,
        CanManageOperatorBookings,
    ]

    def get_queryset(self):
        staff = OperatorStaff.objects.select_related(
            'operator'
        ).get(user=self.request.user)

        return Booking.objects.filter(
            schedule__operator=staff.operator
        ).select_related(
            'user',
            'schedule',
            'schedule__operator',
            'schedule__route',
            'departure',
        ).prefetch_related(
            'seat_reservations',
            'departure_seat_reservations',
            Prefetch(
                'payments',
                queryset=Payment.objects.order_by('-created_at')
            )
        ).order_by('-created_at')


class OperatorBookingDetailView(generics.RetrieveUpdateAPIView):

    permission_classes = [
        permissions.IsAuthenticated,
        CanManageOperatorBookings,
    ]

    def get_queryset(self):
        staff = OperatorStaff.objects.select_related(
            'operator'
        ).get(user=self.request.user)

        return Booking.objects.filter(
            schedule__operator=staff.operator
        ).select_related(
            'user',
            'schedule',
            'schedule__operator',
            'schedule__route',
            'departure',
        ).prefetch_related(
            'seat_reservations',
            'departure_seat_reservations',
            Prefetch(
                'payments',
                queryset=Payment.objects.order_by('-created_at')
            )
        )

    def get_serializer_class(self):
        if self.request.method in ['PUT', 'PATCH']:
            return OperatorBookingActionSerializer

        return BookingSerializer

    def perform_update(self, serializer):
        with transaction.atomic():
            booking = serializer.save()

            if booking.status == 'REJECTED':
                booking.departure_seat_reservations.all().delete()
                booking.seat_reservations.all().delete()