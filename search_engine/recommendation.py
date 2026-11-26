
from decimal import Decimal, InvalidOperation
from datetime import date, time, timedelta

from django.utils import timezone

from routes.models import Route
from schedules.models import Schedule, Departure
from fares.models import Fare


DEPARTURE_PERIODS = {
    "morning": (time(5, 0), time(11, 59, 59)),
    "afternoon": (time(12, 0), time(16, 59, 59)),
    "evening": (time(17, 0), time(22, 59, 59)),
}


def recommend_journeys(
    origin,
    destination,
    max_fare=None,
    departure_period=None,
    preferred_operator=None,
    travel_date=None,
):
    """
    Find and rank actual dated departures using passenger preferences.

    If travel_date is omitted, the next available future departure date
    is selected.
    """

    if not origin or not destination:
        raise ValueError("Origin and destination are required.")

    if departure_period:
        departure_period = departure_period.strip().lower()

        if departure_period not in DEPARTURE_PERIODS:
            raise ValueError(
                "Departure period must be morning, afternoon or evening."
            )

    if max_fare is not None:
        try:
            max_fare = Decimal(str(max_fare))

            if not max_fare.is_finite() or max_fare < 0:
                raise ValueError(
                    "Maximum fare must be a valid positive amount."
                )

        except (InvalidOperation, TypeError):
            raise ValueError("Please provide a valid maximum fare.")

    today = timezone.localdate()

    # Validate the requested travel date.
    if travel_date:
        try:
            selected_date = (
                travel_date
                if isinstance(travel_date, date)
                else date.fromisoformat(str(travel_date))
            )
        except (ValueError, TypeError):
            raise ValueError("Please provide a valid travel date.")

        if selected_date < today:
            raise ValueError("Travel date cannot be in the past.")
    else:
        selected_date = None

    # Find active routes matching the requested journey.
    routes = Route.objects.filter(
        origin__iexact=origin.strip(),
        destination__iexact=destination.strip(),
        is_active=True,
    )

    route_ids = list(routes.values_list("id", flat=True))

    if not route_ids:
        return []

    schedules = Schedule.objects.filter(
        route_id__in=route_ids
    ).select_related(
        "route",
        "operator",
    )

    schedule_ids = list(schedules.values_list("id", flat=True))

    if not schedule_ids:
        return []

    # Only recommend actual, active dated departures.
    departures = Departure.objects.filter(
        schedule_id__in=schedule_ids,
        is_active=True,
        travel_date__gte=today,
    ).select_related(
        "schedule",
        "schedule__route",
        "schedule__operator",
    )

    if selected_date is not None:
        departures = departures.filter(
            travel_date=selected_date
        )
    else:
        # Without a requested date, use the next available date.
        selected_date = departures.order_by(
            "travel_date"
        ).values_list(
            "travel_date",
            flat=True
        ).first()

        if selected_date is None:
            return []

        departures = departures.filter(
            travel_date=selected_date
        )

    # Retrieve fares for matching routes.
    fares = Fare.objects.filter(
        route_id__in=route_ids
    ).select_related("operator")

    # Match each fare to its route AND operator.
    fare_lookup = {
        (fare.route_id, fare.operator_id): fare
        for fare in fares
    }

    candidates = []

    for departure in departures.order_by(
        "schedule__departure_time"
    ):

        schedule = departure.schedule

        fare = fare_lookup.get(
            (schedule.route_id, schedule.operator_id)
        )

        if fare is None:
            continue

        price = fare.price_ksh

        if max_fare is not None and price > max_fare:
            continue

        if departure_period:
            start_time, end_time = DEPARTURE_PERIODS[
                departure_period
            ]

            if not start_time <= schedule.departure_time <= end_time:
                continue

        candidates.append({
            "departure": departure,
            "schedule": schedule,
            "fare": fare,
        })

    if not candidates:
        return []

    lowest_fare = min(
        item["fare"].price_ksh for item in candidates
    )

    recommendations = []

    for item in candidates:

        departure = item["departure"]
        schedule = item["schedule"]
        fare = item["fare"]

        score = 0
        reasons = []

        if departure_period:
            score += 40
            reasons.append(
                f"Departs during your preferred {departure_period} period"
            )

        if preferred_operator:
            if (
                schedule.operator.name.strip().lower()
                == preferred_operator.strip().lower()
            ):
                score += 40
                reasons.append(
                    f"Matches your preferred operator, "
                    f"{schedule.operator.name}"
                )

        if fare.price_ksh > 0:
            price_score = (
                lowest_fare / fare.price_ksh
            ) * 20

            score += float(price_score)

        if fare.price_ksh == lowest_fare:
            reasons.append("One of the cheapest matching journeys")

        if max_fare is not None:
            reasons.append("Within your stated budget")

        if not reasons:
            reasons.append("Matches your requested route")

        # Determine the arrival date for overnight journeys.
        arrival_date = departure.travel_date

        if schedule.arrival_time <= schedule.departure_time:
            arrival_date += timedelta(days=1)

        recommendations.append({
            "schedule_id": schedule.id,
            "departure_id": departure.id,
            "travel_date": departure.travel_date.isoformat(),
            "arrival_date": arrival_date.isoformat(),
            "operator": schedule.operator.name,
            "route": (
                f"{schedule.route.origin} to "
                f"{schedule.route.destination}"
            ),
            "fare": str(fare.price_ksh),
            "departure_time": schedule.departure_time.strftime("%H:%M"),
            "arrival_time": schedule.arrival_time.strftime("%H:%M"),
            "booking_url": schedule.operator.booking_url,
            "recommendation_score": round(score, 2),
            "recommendation_reasons": reasons,
        })

    recommendations.sort(
        key=lambda journey: (
            -journey["recommendation_score"],
            Decimal(journey["fare"]),
            journey["departure_time"],
        )
    )

    return recommendations
