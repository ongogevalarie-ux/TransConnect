
from django.contrib import admin
from .models import OperatorStaff


@admin.register(OperatorStaff)
class OperatorStaffAdmin(admin.ModelAdmin):
    list_display = (
        'user',
        'operator',
        'role',
        'created_at',
    )

    list_filter = ('role', 'operator')

    search_fields = (
        'user__username',
        'user__email',
        'operator__name',
    )
