
import re
from datetime import timedelta

from django.utils import timezone

from routes.models import Route


def interpret_question(question):
    """
    Interpret a passenger's natural-language travel request.

    Extracts:
    - Origin
    - Destination
    - Maximum fare
    - Departure period
    - Travel date
    - Cheapest-first preference
    """

    if not question or not question.strip():
        return {
            "error": "Please enter a travel question."
        }

    text = question.lower().strip()

    preferences = {
        "origin": None,
        "destination": None,
        "max_fare": None,
        "departure_period": None,
        "preferred_operator": None,
        "sort_by_price": False,
        "travel_date": None,
        "missing_fields": [],
    }

    # 1. Identify origin and destination from active database routes.
    routes = Route.objects.filter(is_active=True)

    matching_routes = []

    for route in routes:
        origin = route.origin.strip()
        destination = route.destination.strip()

        if (
            origin.lower() in text
            and destination.lower() in text
        ):
            matching_routes.append(route)

    if matching_routes:
        selected_route = matching_routes[0]
        preferences["origin"] = selected_route.origin
        preferences["destination"] = selected_route.destination

    else:
        # Try to identify individual locations when the route
        # has not been fully specified.
        known_origins = set(
            routes.values_list("origin", flat=True)
        )
        known_destinations = set(
            routes.values_list("destination", flat=True)
        )

        for location in known_origins:
            if location.lower() in text:
                preferences["origin"] = location
                break

        for location in known_destinations:
            if location.lower() in text:
                preferences["destination"] = location
                break

    # 2. Extract a maximum budget.
    budget_pattern = (
        r"(?:under|below|less than|max(?:imum)?(?: of)?|"
        r"budget(?: of)?|within)\s*"
        r"(?:ksh|kes|sh)?\s*([\d,]+)"
    )

    budget_match = re.search(budget_pattern, text)

    if budget_match:
        preferences["max_fare"] = int(
            budget_match.group(1).replace(",", "")
        )

    # 3. Identify cheap/cheapest preference.
    if any(word in text for word in [
        "cheap",
        "cheapest",
        "lowest fare",
        "lowest price",
        "affordable",
    ]):
        preferences["sort_by_price"] = True

    # 4. Identify departure period.
    if any(word in text for word in [
        "morning",
        "early morning",
    ]):
        preferences["departure_period"] = "morning"

    elif "afternoon" in text:
        preferences["departure_period"] = "afternoon"

    elif "evening" in text or "at night" in text:
        preferences["departure_period"] = "evening"

    # 5. Identify relative travel dates.
    today = timezone.localdate()

    if "day after tomorrow" in text:
        preferences["travel_date"] = (
            today + timedelta(days=2)
        ).isoformat()

    elif "tomorrow" in text:
        preferences["travel_date"] = (
            today + timedelta(days=1)
        ).isoformat()

    elif "today" in text:
        preferences["travel_date"] = today.isoformat()

    # 6. Identify missing information.
    if not preferences["origin"]:
        preferences["missing_fields"].append("origin")

    if not preferences["destination"]:
        preferences["missing_fields"].append("destination")

    if preferences["missing_fields"]:
        preferences["message"] = (
            "Please specify your departure town and destination."
        )
    else:
        preferences["message"] = (
            "I understood your travel preferences."
        )

    return preferences
