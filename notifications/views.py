from django.db.models import Q

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions

from accounts.models import OperatorStaff
from .models import Notification, NotificationRead
from .serializers import NotificationSerializer


class OperatorNotificationView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):

        staff = OperatorStaff.objects.select_related(
            'operator'
        ).filter(
            user=request.user,
            operator__status='active'
        ).first()

        if not staff:
            return Response(
                {'error': 'You are not an active operator staff member.'},
                status=status.HTTP_403_FORBIDDEN
            )

        notifications = Notification.objects.filter(
            Q(operator=staff.operator)
            | Q(recipient=request.user)
            | Q(
                operator__isnull=True,
                recipient__isnull=True,
                notification_type='ANNOUNCEMENT'
            )
        ).distinct()

        unread_count = notifications.exclude(
            read_records__user=request.user
        ).distinct().count()

        serializer = NotificationSerializer(
            notifications,
            many=True,
            context={'request': request}
        )

        return Response({
            'unread_count': unread_count,
            'notifications': serializer.data
        })


class MarkNotificationReadView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, notification_id):

        staff = OperatorStaff.objects.select_related(
            'operator'
        ).filter(
            user=request.user,
            operator__status='active'
        ).first()

        if not staff:
            return Response(
                {'error': 'You are not an active operator staff member.'},
                status=status.HTTP_403_FORBIDDEN
            )

        notification = Notification.objects.filter(
            Q(operator=staff.operator)
            | Q(recipient=request.user)
            | Q(
                operator__isnull=True,
                recipient__isnull=True,
                notification_type='ANNOUNCEMENT'
            ),
            id=notification_id
        ).first()

        if not notification:
            return Response(
                {'error': 'Notification not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        NotificationRead.objects.get_or_create(
            notification=notification,
            user=request.user
        )

        return Response({
            'message': 'Notification marked as read.'
        })