from rest_framework import serializers

from .models import Fare
from operators.models import Operator
from accounts.models import OperatorStaff


class FareSerializer(serializers.ModelSerializer):

    operator = serializers.PrimaryKeyRelatedField(
        queryset=Operator.objects.all()
    )

    class Meta:
        model = Fare
        fields = '__all__'

    def get_fields(self):
        fields = super().get_fields()

        request = self.context.get('request')

        if request and request.user.is_authenticated:
            staff_profile = OperatorStaff.objects.filter(
                user=request.user
            ).select_related('operator').first()

            # Operator staff cannot choose or change their company.
            if staff_profile:
                fields['operator'].read_only = True

        return fields