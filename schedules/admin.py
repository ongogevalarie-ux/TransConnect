from django.contrib import admin
from .models import Schedule, Departure


@admin.register(Schedule)
class ScheduleAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'operator',
        'route',
        'departure_time',
        'arrival_time',
        'seat_capacity',
    )


@admin.register(Departure)
class DepartureAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'schedule',
        'travel_date',
        'is_active',
    )

    list_filter = ('travel_date', 'is_active')

    search_fields = (
        'schedule__operator__name',
        'schedule__route__origin',
        'schedule__route__destination',
    )