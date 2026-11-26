
from django.db import models
from operators.models import Operator
from routes.models import Route


class Schedule(models.Model):
    operator = models.ForeignKey(
        Operator,
        on_delete=models.CASCADE,
        related_name='schedules'
    )

    route = models.ForeignKey(
        Route,
        on_delete=models.CASCADE,
        related_name='schedules'
    )

    departure_time = models.TimeField()
    arrival_time = models.TimeField()

    seat_capacity = models.PositiveIntegerField(default=40)

    def __str__(self):
        return f"{self.operator} - {self.route} - {self.departure_time}"

    
class Departure(models.Model):

    schedule = models.ForeignKey(
        Schedule,
        on_delete=models.PROTECT,
        related_name='departures'
    )

    travel_date = models.DateField()

    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['schedule', 'travel_date'],
                name='unique_schedule_departure_date'
            )
        ]

        ordering = ['travel_date']

    def __str__(self):
        return (
            f"{self.schedule.operator} - "
            f"{self.schedule.route} - "
            f"{self.travel_date}"
        )

