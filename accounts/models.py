
from django.conf import settings
from django.db import models
from operators.models import Operator


class OperatorStaff(models.Model):

    ROLE_CHOICES = [
        ('COMPANY_ADMIN', 'Company Admin'),
        ('OPERATIONS_MANAGER', 'Operations Manager'),
        ('BOOKING_OFFICER', 'Booking Officer'),
        ('FINANCE_OFFICER', 'Finance Officer'),
    ]

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='operator_staff_profile'
    )

    operator = models.ForeignKey(
        Operator,
        on_delete=models.CASCADE,
        related_name='staff_members'
    )

    role = models.CharField(
        max_length=30,
        choices=ROLE_CHOICES
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user.username} - {self.operator.name} ({self.role})"
