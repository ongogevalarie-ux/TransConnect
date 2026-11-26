
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from rest_framework.exceptions import AuthenticationFailed
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import OperatorStaff

from operators.models import Operator


class OperatorRegistrationSerializer(serializers.Serializer):

    company_name = serializers.CharField(max_length=100)
    description = serializers.CharField(required=False, allow_blank=True)
    contact = serializers.CharField(max_length=100)
    booking_url = serializers.URLField()

    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False
    )

    def validate_company_name(self, value):
        value = value.strip()

        if Operator.objects.filter(name__iexact=value).exists():
            raise serializers.ValidationError(
                "A company with this name is already registered."
            )

        return value

    def validate_username(self, value):
        value = value.strip()

        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError(
                "This username is already taken."
            )

        return value

    def validate_email(self, value):
        value = value.strip().lower()

        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        return value

    def validate_password(self, value):
        validate_password(value)
        return value



class OperatorTokenObtainPairSerializer(TokenObtainPairSerializer):

    def validate(self, attrs):

        data = super().validate(attrs)

        staff_profile = (
            OperatorStaff.objects
            .select_related('operator')
            .filter(user=self.user)
            .first()
        )

        if staff_profile and staff_profile.operator.status != 'active':
            raise AuthenticationFailed(
                'Your company registration is still awaiting '
                'administrator approval.'
            )

        return data
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

User = get_user_model()


class OperatorStaffCreateSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False
    )
    role = serializers.ChoiceField(
        choices=[
            ('OPERATIONS_MANAGER', 'Operations Manager'),
            ('BOOKING_OFFICER', 'Booking Officer'),
            ('FINANCE_OFFICER', 'Finance Officer'),
        ]
    )

    def validate_username(self, value):
        value = value.strip()

        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError(
                "This username is already taken."
            )

        return value

    def validate_email(self, value):
        value = value.strip().lower()

        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        return value

    def validate_password(self, value):
        validate_password(value)
        return value