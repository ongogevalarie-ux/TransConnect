from rest_framework import viewsets
from rest_framework.permissions import BasePermission, AllowAny

from .models import Schedule, Departure
from .serializers import ScheduleSerializer, DepartureSerializer
from accounts.models import OperatorStaff

from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView
from django.shortcuts import get_object_or_404

from .models import Departure
from .serializers import DepartureSerializer

class CanManageSchedules(BasePermission):

    def has_permission(self, request, view):

        if not request.user.is_authenticated:
            return False

        if request.user.is_staff:
            return True

        staff_profile = OperatorStaff.objects.filter(
            user=request.user
        ).select_related('operator').first()

        if not staff_profile:
            return False

        if staff_profile.operator.status != 'active':
            return False

        return staff_profile.role in [
            'COMPANY_ADMIN',
            'OPERATIONS_MANAGER'
        ]


class ScheduleViewSet(viewsets.ModelViewSet):

    serializer_class = ScheduleSerializer

    def get_queryset(self):

        user = self.request.user

        # System administrators can access all schedules.
        if user.is_authenticated and user.is_staff:
            return Schedule.objects.select_related(
                'operator', 'route'
            ).all()

        # Operator staff can only access their company's schedules.
        if user.is_authenticated:

            staff_profile = OperatorStaff.objects.filter(
                user=user
            ).select_related('operator').first()

            if staff_profile:

                if staff_profile.operator.status == 'active':
                    return Schedule.objects.filter(
                        operator=staff_profile.operator
                    ).select_related('operator', 'route')

                return Schedule.objects.none()

        # Passengers and public visitors see active operators only.
        return Schedule.objects.filter(
            operator__status='active'
        ).select_related('operator', 'route')

    def get_permissions(self):

        if self.action in ['list', 'retrieve']:
            return [AllowAny()]

        return [CanManageSchedules()]

    def perform_create(self, serializer):

        user = self.request.user

        staff_profile = OperatorStaff.objects.filter(
            user=user
        ).select_related('operator').first()

        if staff_profile:
            serializer.save(operator=staff_profile.operator)
        else:
            serializer.save()

class OperatorDepartureListCreateView(generics.ListCreateAPIView):
    serializer_class = DepartureSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if user.is_staff:
            return Departure.objects.select_related(
                'schedule',
                'schedule__operator',
                'schedule__route',
            ).order_by('travel_date')

        staff_profile = OperatorStaff.objects.filter(
            user=user
        ).select_related('operator').first()

        if not staff_profile or staff_profile.operator.status != 'active':
            return Departure.objects.none()

        return Departure.objects.filter(
            schedule__operator=staff_profile.operator
        ).select_related(
            'schedule',
            'schedule__operator',
            'schedule__route',
        ).order_by('travel_date')

    def perform_create(self, serializer):
        user = self.request.user

        if user.is_staff:
            serializer.save()
            return

        staff_profile = OperatorStaff.objects.filter(
            user=user
        ).select_related('operator').first()

        if not staff_profile or staff_profile.operator.status != 'active':
            raise PermissionDenied(
                "You do not have access to an active operator account."
            )

        if staff_profile.role not in [
            'COMPANY_ADMIN',
            'OPERATIONS_MANAGER',
        ]:
            raise PermissionDenied(
                "You are not authorised to create departures."
            )

        schedule = serializer.validated_data['schedule']

        if schedule.operator_id != staff_profile.operator_id:
            raise PermissionDenied(
                "You can only create departures for your own company."
            )

        serializer.save()


class OperatorDepartureDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_departure(self, request, pk):
        user = request.user

        queryset = Departure.objects.select_related(
            'schedule',
            'schedule__operator',
            'schedule__route',
        )

        if not user.is_staff:
            staff_profile = OperatorStaff.objects.filter(
                user=user
            ).select_related('operator').first()

            if not staff_profile or staff_profile.operator.status != 'active':
                raise PermissionDenied(
                    "You do not have access to an active operator account."
                )

            queryset = queryset.filter(
                schedule__operator=staff_profile.operator
            )

        return get_object_or_404(queryset, pk=pk)

    def patch(self, request, pk):
        departure = self.get_departure(request, pk)

        if not request.user.is_staff:
            staff_profile = OperatorStaff.objects.filter(
                user=request.user
            ).first()

            if staff_profile.role not in [
                'COMPANY_ADMIN',
                'OPERATIONS_MANAGER',
            ]:
                raise PermissionDenied(
                    "You are not authorised to update departures."
                )

        if set(request.data.keys()) != {'is_active'}:
            return Response(
                {
                    'detail': (
                        'Only the departure active status can be '
                        'updated through this endpoint.'
                    )
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = DepartureSerializer(
            departure,
            data=request.data,
            partial=True
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data)