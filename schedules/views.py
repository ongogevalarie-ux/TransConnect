from rest_framework import viewsets
from rest_framework.permissions import BasePermission, AllowAny

from .models import Schedule
from .serializers import ScheduleSerializer
from accounts.models import OperatorStaff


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