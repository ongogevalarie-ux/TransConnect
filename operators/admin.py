
from django.contrib import admin
from .models import Operator


@admin.register(Operator)
class OperatorAdmin(admin.ModelAdmin):

    list_display = (
        'name',
        'contact',
        'status',
    )

    list_filter = ('status',)

    search_fields = (
        'name',
        'contact',
    )

    list_editable = ('status',)
