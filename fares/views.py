from rest_framework import viewsets
from rest_framework.permissions import BasePermission, AllowAny

from .models import Fare
from .serializers import FareSerializer
from accounts.models import OperatorStaff


class CanManageFares(BasePermission):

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
            'OPERATIONS_MANAGER',
        ]


class FareViewSet(viewsets.ModelViewSet):

    serializer_class = FareSerializer

    def get_queryset(self):

        user = self.request.user

        if user.is_authenticated and user.is_staff:
            return Fare.objects.select_related(
                'operator', 'route'
            ).all()

        if user.is_authenticated:
            staff_profile = OperatorStaff.objects.filter(
                user=user
            ).select_related('operator').first()

            if staff_profile:
                if staff_profile.operator.status == 'active':
                    return Fare.objects.filter(
                        operator=staff_profile.operator
                    ).select_related('operator', 'route')

                return Fare.objects.none()

        return Fare.objects.filter(
            operator__status='active'
        ).select_related('operator', 'route')

    def get_permissions(self):

        if self.action in ['list', 'retrieve']:
            return [AllowAny()]

        return [CanManageFares()]

    def perform_create(self, serializer):
        user = self.request.user

        staff_profile = OperatorStaff.objects.filter(
        user=user
        ).select_related('operator').first()

        if staff_profile:
            serializer.save(operator=staff_profile.operator)
        else:
            serializer.save()