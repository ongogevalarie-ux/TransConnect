from django.db.migrations import serializer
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
from notifications.models import Notification
from .serializers import ( BookingSerializer, AdminBookingSerializer, OperatorBookingActionSerializer)

from django.db.models import Prefetch, Count, Sum, Q
from django.utils import timezone
from datetime import date, timedelta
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
        booking = serializer.save(user=self.request.user)

        operator = booking.schedule.operator
        route = booking.schedule.route

        Notification.objects.create(
            operator=operator,
        title="New Passenger Booking",
        message=(
            f"A new booking has been submitted for "
            f"{route.origin} to {route.destination}."
        ),
        notification_type="BOOKING"
    )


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

class CanViewOperatorReports(BasePermission):

    allowed_roles = [
        'COMPANY_ADMIN',
        'OPERATIONS_MANAGER',
        'FINANCE_OFFICER',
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


class OperatorReportsView(APIView):

    permission_classes = [
        permissions.IsAuthenticated,
        CanViewOperatorReports,
    ]

    def get(self, request):

        staff = OperatorStaff.objects.select_related(
            'operator'
        ).get(user=request.user)

        operator = staff.operator

        # ---------------------------------
        # DATE FILTER
        # ---------------------------------

        today = timezone.localdate()
        period = request.query_params.get('period', 'month')

        if period == 'day':
            start_date = today

        elif period == 'week':
            start_date = today - timedelta(days=today.weekday())

        elif period == 'month':
            start_date = today.replace(day=1)

        elif period == 'all':
            start_date = None

        else:
            return Response(
                {'error': 'Invalid period. Use day, week, month or all.'},
                status=400
            )

        end_date = today

        # Optional custom date filters
        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')

        if date_from:
            try:
                start_date = date.fromisoformat(date_from)
            except ValueError:
                return Response(
                    {'error': 'Invalid date_from. Use YYYY-MM-DD.'},
                    status=400
                )

        if date_to:
            try:
                end_date = date.fromisoformat(date_to)
            except ValueError:
                return Response(
                    {'error': 'Invalid date_to. Use YYYY-MM-DD.'},
                    status=400
                )

        if start_date and start_date > end_date:
            return Response(
                {'error': 'date_from cannot be later than date_to.'},
                status=400
            )

        # ---------------------------------
        # OPERATOR BOOKINGS
        # ---------------------------------

        bookings = Booking.objects.filter(
            schedule__operator=operator
        )

        if start_date:
            bookings = bookings.filter(
                created_at__date__gte=start_date
            )

        bookings = bookings.filter(
            created_at__date__lte=end_date
        )

        booking_status = bookings.values(
            'status'
        ).annotate(
            count=Count('id')
        )

        total_bookings = bookings.count()

        # ---------------------------------
        # PAYMENT REPORT
        # ---------------------------------

        payments = Payment.objects.filter(
            booking__schedule__operator=operator
        )

        if start_date:
            payments = payments.filter(
                created_at__date__gte=start_date
            )

        payments = payments.filter(
            created_at__date__lte=end_date
        )

        payment_status = payments.values(
            'status'
        ).annotate(
            count=Count('id')
        )

        # ---------------------------------
        # VERIFIED REVENUE
        # ---------------------------------

        verified_payments = Payment.objects.filter(
            booking__schedule__operator=operator,
            status='SUCCESS',
            safaricom_verified=True,
        )

        revenue_date_filter = Q(
            paid_at__date__lte=end_date
        )

        if start_date:
            revenue_date_filter &= Q(
                paid_at__date__gte=start_date
            )

        # Use verified_at if paid_at is unavailable.
        fallback_date_filter = Q(
            paid_at__isnull=True,
            verified_at__date__lte=end_date
        )

        if start_date:
            fallback_date_filter &= Q(
                verified_at__date__gte=start_date
            )

        verified_payments = verified_payments.filter(
            revenue_date_filter | fallback_date_filter
        )

        revenue_data = verified_payments.aggregate(
            total_revenue=Sum('amount'),
            successful_payments=Count('id')
        )

        # ---------------------------------
        # POPULAR ROUTES
        # ---------------------------------

        popular_routes = bookings.values(
            'schedule__route__origin',
            'schedule__route__destination'
        ).annotate(
            booking_count=Count('id')
        ).order_by(
            '-booking_count'
        )[:10]

        # ---------------------------------
        # DEPARTURE PERFORMANCE
        # ---------------------------------

        departure_performance = bookings.filter(
            departure__isnull=False
        ).values(
            'departure__travel_date',
            'schedule__route__origin',
            'schedule__route__destination',
            'schedule__departure_time'
        ).annotate(
            booking_count=Count('id')
        ).order_by(
            '-departure__travel_date'
        )[:20]

        return Response({

            'operator': operator.name,

            'period': {
                'type': period,
                'date_from': start_date,
                'date_to': end_date,
            },

            'booking_summary': {
                'total_bookings': total_bookings,
                'status_breakdown': list(booking_status),
            },

            'revenue_summary': {
                'verified_revenue': (
                    revenue_data['total_revenue'] or 0
                ),
                'successful_verified_payments': (
                    revenue_data['successful_payments'] or 0
                ),
            },

            'payment_summary': {
                'total_payments': payments.count(),
                'status_breakdown': list(payment_status),
            },

            'popular_routes': list(popular_routes),

            'departure_performance': list(departure_performance),

        })