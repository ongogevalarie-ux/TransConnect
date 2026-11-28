from django.urls import path
from .views import (
    OperatorNotificationView,
    MarkNotificationReadView,
)

urlpatterns = [
    path(
        'operator/',
        OperatorNotificationView.as_view(),
        name='operator-notifications'
    ),
    path(
        'operator/<int:notification_id>/read/',
        MarkNotificationReadView.as_view(),
        name='mark-notification-read'
    ),
]