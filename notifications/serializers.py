from rest_framework import serializers
from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):

    is_read = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            'id',
            'title',
            'message',
            'notification_type',
            'created_at',
            'is_read',
        ]

    def get_is_read(self, obj):
        request = self.context.get('request')

        if not request:
            return False

        return obj.read_records.filter(
            user=request.user
        ).exists()