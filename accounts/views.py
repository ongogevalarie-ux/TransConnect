
from django.contrib.auth.models import User
from django.db import transaction
from django.db.models import Count, Q
from rest_framework.permissions import IsAdminUser
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from operators.models import Operator
from .models import OperatorStaff
from .serializers import (
    OperatorRegistrationSerializer,
    OperatorStaffCreateSerializer,
)


class RegisterView(APIView):

    def post(self, request):

        username = request.data.get('username')
        email = request.data.get('email')
        password = request.data.get('password')

        if not username or not email or not password:
            return Response(
                {
                    'error': 'Username, email and password are required.'
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        if User.objects.filter(username=username).exists():
            return Response(
                {'error': 'Username already exists.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if User.objects.filter(email=email).exists():
            return Response(
                {'error': 'Email already exists.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        user = User.objects.create_user(
            username=username,
            email=email,
            password=password
        )

        return Response(
            {
                'message': 'Account created successfully.',
                'username': user.username
            },
            status=status.HTTP_201_CREATED
        )


class OperatorRegistrationView(APIView):

    permission_classes = [AllowAny]

    def post(self, request):

        serializer = OperatorRegistrationSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST
            )

        data = serializer.validated_data

        with transaction.atomic():

            operator = Operator.objects.create(
                name=data['company_name'],
                description=data.get('description', ''),
                contact=data['contact'],
                booking_url=data['booking_url'],
                status='pending'
            )

            user = User.objects.create_user(
                username=data['username'],
                email=data['email'],
                password=data['password']
            )

            OperatorStaff.objects.create(
                user=user,
                operator=operator,
                role='COMPANY_ADMIN'
            )

        return Response(
            {
                'message': (
                    'Company registration submitted successfully. '
                    'Your account is awaiting administrator approval.'
                ),
                'operator_id': operator.id,
                'company': operator.name,
                'username': user.username,
                'status': operator.status
            },
            status=status.HTTP_201_CREATED
        )
class OperatorStaffCreateView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        staff_profile = (
            OperatorStaff.objects
            .select_related('operator')
            .filter(user=request.user)
            .first()
        )

        if not staff_profile:
            return Response(
                {'error': 'Only operator staff can access this endpoint.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if staff_profile.role != 'COMPANY_ADMIN':
            return Response(
                {'error': 'Only the Company Admin can create staff accounts.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if staff_profile.operator.status != 'active':
            return Response(
                {'error': 'Your company is not active.'},
                status=status.HTTP_403_FORBIDDEN
            )

        serializer = OperatorStaffCreateSerializer(data=request.data)

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST
            )

        data = serializer.validated_data

        with transaction.atomic():

            user = User.objects.create_user(
                username=data['username'],
                email=data['email'],
                password=data['password']
            )

            new_staff = OperatorStaff.objects.create(
                user=user,
                operator=staff_profile.operator,
                role=data['role']
            )

        return Response(
            {
                'message': 'Staff account created successfully.',
                'username': user.username,
                'email': user.email,
                'role': new_staff.role,
                'company': staff_profile.operator.name
            },
            status=status.HTTP_201_CREATED
        )
class OperatorMeView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        staff_profile = (
            OperatorStaff.objects
            .select_related('operator', 'user')
            .filter(user=request.user)
            .first()
        )

        if not staff_profile:
            return Response(
                {'error': 'This account is not registered as operator staff.'},
                status=status.HTTP_403_FORBIDDEN
            )

        if staff_profile.operator.status != 'active':
            return Response(
                {'error': 'Your transport company is not active.'},
                status=status.HTTP_403_FORBIDDEN
            )

        return Response({
            'username': request.user.username,
            'email': request.user.email,
            'operator_id': staff_profile.operator.id,
            'company': staff_profile.operator.name,
            'role': staff_profile.role,
            'role_display': staff_profile.get_role_display(),
        }) 
class AdminPassengerListView(APIView):

    permission_classes = [IsAdminUser]

    def get(self, request):

        passengers = (
            User.objects
            .filter(
                is_staff=False,
                is_superuser=False,
                operator_staff_profile__isnull=True
            )
            .annotate(booking_count=Count('bookings'))
            .order_by('-date_joined')
        )

        search = request.query_params.get('search', '').strip()
        account_status = request.query_params.get('status', '').lower()

        if search:
            passengers = passengers.filter(
                Q(username__icontains=search) |
                Q(email__icontains=search) |
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search)
            )

        if account_status == 'active':
            passengers = passengers.filter(is_active=True)

        elif account_status == 'inactive':
            passengers = passengers.filter(is_active=False)

        data = [
            {
                'id': passenger.id,
                'username': passenger.username,
                'first_name': passenger.first_name,
                'last_name': passenger.last_name,
                'email': passenger.email,
                'date_joined': passenger.date_joined,
                'is_active': passenger.is_active,
                'booking_count': passenger.booking_count,
            }
            for passenger in passengers
        ]

        return Response({
            'count': len(data),
            'passengers': data
        })

class AdminPassengerStatusUpdateView(APIView):

    permission_classes = [IsAdminUser]

    def patch(self, request, passenger_id):

        passenger = User.objects.filter(
            id=passenger_id,
            is_staff=False,
            is_superuser=False,
            operator_staff_profile__isnull=True
        ).first()

        if not passenger:
            return Response(
                {'error': 'Passenger account not found.'},
                status=status.HTTP_404_NOT_FOUND
            )

        is_active = request.data.get('is_active')

        if not isinstance(is_active, bool):
            return Response(
                {'error': 'A valid boolean is_active value is required.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        passenger.is_active = is_active
        passenger.save(update_fields=['is_active'])

        return Response({
            'message': (
                'Passenger account activated successfully.'
                if is_active
                else 'Passenger account deactivated successfully.'
            ),
            'id': passenger.id,
            'username': passenger.username,
            'is_active': passenger.is_active
        })
