
from rest_framework import viewsets
from rest_framework.permissions import (
    AllowAny,
    IsAdminUser,
    BasePermission,
)

from accounts.models import OperatorStaff
from .models import Route
from .serializers import RouteSerializer


class CanCreateRoutes(BasePermission):

    def has_permission(self, request, view):

        if not request.user.is_authenticated:
            return False

        # System administrators can manage routes.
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


class RouteViewSet(viewsets.ModelViewSet):

    queryset = Route.objects.all()
    serializer_class = RouteSerializer

    def get_permissions(self):

        # Anyone can view available routes.
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]

        # Operator managers and administrators can create routes.
        if self.action == 'create':
            return [CanCreateRoutes()]

        # Only system administrators can edit or delete shared routes.
        return [IsAdminUser()]
