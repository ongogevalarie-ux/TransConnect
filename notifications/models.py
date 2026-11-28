from django.db import models
from django.conf import settings
from operators.models import Operator


class Notification(models.Model):

    NOTIFICATION_TYPES = [
        ('BOOKING', 'Booking'),
        ('PAYMENT', 'Payment'),
        ('SCHEDULE', 'Schedule'),
        ('ANNOUNCEMENT', 'Announcement'),
        ('GENERAL', 'General'),
    ]

    operator = models.ForeignKey(
        Operator,
        on_delete=models.CASCADE,
        related_name='notifications',
        null=True,
        blank=True
    )

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications',
        null=True,
        blank=True
    )

    payment = models.ForeignKey(
        'payments.Payment',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='notifications'
    )

    title = models.CharField(max_length=200)
    message = models.TextField()

    notification_type = models.CharField(
        max_length=20,
        choices=NOTIFICATION_TYPES,
        default='GENERAL'
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        constraints = [
            models.UniqueConstraint(
                fields=['payment', 'notification_type'],
                condition=models.Q(payment__isnull=False),
                name='unique_payment_notification_type'
            )
        ]

    def __str__(self):
        return self.title


class NotificationRead(models.Model):

    notification = models.ForeignKey(
        Notification,
        on_delete=models.CASCADE,
        related_name='read_records'
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notification_read_records'
    )

    read_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['notification', 'user'],
                name='unique_notification_read_per_user'
            )
        ]

    def __str__(self):
        return f"{self.user} - {self.notification.title}"