
from datetime import date, timedelta

from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from bookings.models import DepartureSeatReservation
from routes.models import Route
from fares.models import Fare
from schedules.models import Schedule, Departure



def serialize_departure(departure, fare):
    schedule = departure.schedule
    route = schedule.route

    now = timezone.localtime()

    # Count seats occupied by pending or confirmed bookings.
    occupied_count = DepartureSeatReservation.objects.filter(
        departure=departure,
        booking__status__in=["PENDING", "CONFIRMED"]
    ).values("seat_number").distinct().count()

    available_count = max(
        schedule.seat_capacity - occupied_count,
        0
    )

    # Determine departure availability.
    if not departure.is_active:
        availability_status = "INACTIVE"

    elif departure.travel_date < now.date():
        availability_status = "DEPARTED"

    elif (
        departure.travel_date == now.date()
        and schedule.departure_time <= now.time().replace(tzinfo=None)
    ):
        availability_status = "DEPARTED"

    elif available_count == 0:
        availability_status = "FULLY_BOOKED"

    else:
        availability_status = "AVAILABLE"

    arrival_date = departure.travel_date

    # An arrival time equal to or earlier than departure
    # means the journey arrives on the following day.
    if schedule.arrival_time <= schedule.departure_time:
        arrival_date += timedelta(days=1)

    return {
        "schedule_id": schedule.id,
        "departure_id": departure.id,
        "travel_date": departure.travel_date.isoformat(),
        "arrival_date": arrival_date.isoformat(),
        "operator": schedule.operator.name,
        "route": f"{route.origin} → {route.destination}",
        "origin": route.origin,
        "destination": route.destination,
        "fare": str(fare.price_ksh),
        "departure_time": schedule.departure_time.strftime("%H:%M"),
        "arrival_time": schedule.arrival_time.strftime("%H:%M"),
        "booking_url": schedule.operator.booking_url,

        "availability_status": availability_status,
        "seat_capacity": schedule.seat_capacity,
        "occupied_seats": occupied_count,
        "available_seats": available_count,
    }



class SearchView(APIView):

    def get(self, request):
        origin = request.query_params.get("origin")
        destination = request.query_params.get("destination")
        travel_date = request.query_params.get("travel_date")

        if not origin or not destination:
            return Response(
                {"error": "Please provide both origin and destination."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        today = timezone.localdate()

        if travel_date:
            try:
                selected_date = date.fromisoformat(travel_date)
            except (ValueError, TypeError):
                return Response(
                    {
                        "error": (
                            "Please provide a valid travel date "
                            "in YYYY-MM-DD format."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if selected_date < today:
                return Response(
                    {"error": "Travel date cannot be in the past."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            selected_date = None

        routes = Route.objects.filter(
            origin__iexact=origin.strip(),
            destination__iexact=destination.strip(),
            is_active=True,
        )

        route_ids = list(routes.values_list("id", flat=True))

        if not route_ids:
            return Response([])

        departures = Departure.objects.filter(
            schedule__route_id__in=route_ids,
            travel_date__gte=today,
        ).select_related(
            "schedule",
            "schedule__operator",
            "schedule__route",
        )

        if selected_date:
            departures = departures.filter(
                travel_date=selected_date
            )
        else:
            selected_date = departures.order_by(
                "travel_date"
            ).values_list(
                "travel_date",
                flat=True,
            ).first()

            if selected_date is None:
                return Response([])

            departures = departures.filter(
                travel_date=selected_date
            )

        fares = Fare.objects.filter(
            route_id__in=route_ids
        ).select_related("operator")

        fare_lookup = {
            (fare.route_id, fare.operator_id): fare
            for fare in fares
        }

        results = []

        for departure in departures.order_by(
            "schedule__departure_time"
        ):
            schedule = departure.schedule

            fare = fare_lookup.get(
                (schedule.route_id, schedule.operator_id)
            )

            if fare is None:
                continue

            results.append(
                serialize_departure(departure, fare)
            )

        return Response(results)


class FeaturedRoutesView(APIView):

    def get(self, request):
        today = timezone.localdate()

        departures = Departure.objects.filter(
            travel_date__gte=today,
        ).select_related(
            "schedule",
            "schedule__operator",
            "schedule__route",
        ).order_by(
            "travel_date",
            "schedule__departure_time",
        )

        fares = Fare.objects.select_related("operator")

        fare_lookup = {
            (fare.route_id, fare.operator_id): fare
            for fare in fares
        }

        results = []

        for departure in departures:
            schedule = departure.schedule

            fare = fare_lookup.get(
                (schedule.route_id, schedule.operator_id)
            )

            if fare is None:
                continue

            results.append(
                serialize_departure(departure, fare)
            )

            if len(results) >= 18:
                break

        return Response(results)
