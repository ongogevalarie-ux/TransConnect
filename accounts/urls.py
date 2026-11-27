
from django.urls import path

from rest_framework_simplejwt.views import TokenRefreshView

from .views import RegisterView, OperatorRegistrationView
from .serializers import OperatorTokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from .views import (
    RegisterView,
    OperatorRegistrationView,
    OperatorStaffCreateView,
    OperatorMeView,
    AdminPassengerListView,
    AdminPassengerStatusUpdateView
)

class OperatorAwareTokenObtainPairView(TokenObtainPairView):
    serializer_class = OperatorTokenObtainPairSerializer


urlpatterns = [
    path('register/', RegisterView.as_view(), name='register'),

    path(
        'operator/register/',
        OperatorRegistrationView.as_view(),
        name='operator-register'
    ),

    path(
        'login/',
        OperatorAwareTokenObtainPairView.as_view(),
        name='login'
    ),

    path('refresh/', TokenRefreshView.as_view(), name='token_refresh'),
    path(
    'operator/staff/',
    OperatorStaffCreateView.as_view(),
    name='operator-staff-create'
),
path(
    'operator/me/',
    OperatorMeView.as_view(),
    name='operator-me'
),
path(
    'admin/passengers/',
    AdminPassengerListView.as_view(),
    name='admin-passengers'
),
path(
    'admin/passengers/<int:passenger_id>/status/',
    AdminPassengerStatusUpdateView.as_view(),
    name='admin-passenger-status-update'
),
]
