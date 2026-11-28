
from django.urls import path
from .views import (
    BookingListCreateView,
    BookingDetailView,
    AdminBookingListView,
    AdminBookingDetailView,
    ScheduleSeatAvailabilityView,
    DepartureSeatAvailabilityView,
    OperatorBookingListView,
    OperatorBookingDetailView,
    OperatorReportsView
)

urlpatterns = [

    # Passenger booking endpoints
    path(
        '',
        BookingListCreateView.as_view(),
        name='booking-list'
    ),

    path(
        '<int:pk>/',
        BookingDetailView.as_view(),
        name='booking-detail'
    ),
        # Operator booking management
    path(
        'operator/',
        OperatorBookingListView.as_view(),
        name='operator-booking-list'
    ),

    path(
        'operator/<int:pk>/',
        OperatorBookingDetailView.as_view(),
        name='operator-booking-detail'
    ),

    # Administrator endpoints
    path(
        'admin/',
        AdminBookingListView.as_view(),
        name='admin-booking-list'
    ),

    path(
        'admin/<int:pk>/',
        AdminBookingDetailView.as_view(),
        name='admin-booking-detail'
    ),

    # Legacy schedule-based seat availability
    path(
        'schedules/<int:schedule_id>/seats/',
        ScheduleSeatAvailabilityView.as_view(),
        name='schedule-seat-availability'
    ),

    # New date-specific seat availability
    path(
        'departures/<int:departure_id>/seats/',
        DepartureSeatAvailabilityView.as_view(),
        name='departure-seat-availability'
    ),
    path(
    'operator/reports/',
    OperatorReportsView.as_view(),
    name='operator-reports',
),
]
