from datetime import date

from django.utils import timezone
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

from .assistant import interpret_question
from .recommendation import recommend_journeys


class AITravelAssistantView(APIView):

    def post(self, request):
        question = request.data.get("question")
        selected_date = request.data.get("travel_date")

        if not isinstance(question, str) or not question.strip():
            return Response(
                {"error": "Please enter a travel question."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        preferences = interpret_question(question)

        # A date explicitly selected on the calendar takes priority
        # over relative dates detected in the written question.
        if selected_date:
            try:
                parsed_date = date.fromisoformat(selected_date)
            except (ValueError, TypeError):
                return Response(
                    {"error": "Please select a valid travel date."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if parsed_date < timezone.localdate():
                return Response(
                    {"error": "Travel date cannot be in the past."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            preferences["travel_date"] = parsed_date.isoformat()

        if preferences.get("missing_fields"):
            return Response({
                "message": preferences["message"],
                "preferences": preferences,
                "recommendations": [],
            })

        try:
            recommendations = recommend_journeys(
                origin=preferences["origin"],
                destination=preferences["destination"],
                max_fare=preferences["max_fare"],
                departure_period=preferences["departure_period"],
                preferred_operator=preferences["preferred_operator"],
                travel_date=preferences["travel_date"],
            )

            if recommendations and not preferences["travel_date"]:
                preferences["travel_date"] = (
                    recommendations[0]["travel_date"]
                )

            if preferences["sort_by_price"]:
                recommendations.sort(
                    key=lambda journey: (
                        float(journey["fare"]),
                        journey["departure_time"],
                    )
                )

            if recommendations:
                message = (
                    f"I found {len(recommendations)} matching "
                    f"journeys for {preferences['travel_date']}."
                )
            else:
                message = (
                    "Sorry, I could not find active departures "
                    "matching your preferences for the selected date."
                )

            return Response({
                "message": message,
                "preferences": preferences,
                "recommendations": recommendations,
            })

        except ValueError as error:
            return Response(
                {"error": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )