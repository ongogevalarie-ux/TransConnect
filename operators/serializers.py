
from rest_framework import serializers
from .models import Operator


class OperatorSerializer(serializers.ModelSerializer):

    class Meta:
        model = Operator
        fields = [
            'id',
            'name',
            'description',
            'contact',
            'logo',
            'booking_url',
            'status',
        ]
        read_only_fields = ['id']
