from django.urls import path, include
from rest_framework.routers import DefaultRouter

from .views import (
    ScheduleViewSet,
    OperatorDepartureListCreateView,
    OperatorDepartureDetailView,
)

router = DefaultRouter()

router.register(
    r'',
    ScheduleViewSet,
    basename='schedule'
)

urlpatterns = [
    path(
        'departures/',
        OperatorDepartureListCreateView.as_view(),
        name='operator-departure-list-create'
    ),

    path(
        'departures/<int:pk>/',
        OperatorDepartureDetailView.as_view(),
        name='operator-departure-detail'
    ),

    path('', include(router.urls)),
]