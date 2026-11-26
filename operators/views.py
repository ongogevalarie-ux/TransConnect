from rest_framework import viewsets
from rest_framework.permissions import IsAdminUser, AllowAny

from .models import Operator
from .serializers import OperatorSerializer


class OperatorViewSet(viewsets.ModelViewSet):

    serializer_class = OperatorSerializer

    def get_queryset(self):
        if self.request.user.is_authenticated and self.request.user.is_staff:
            return Operator.objects.all()

        return Operator.objects.filter(status='active')

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]

        return [IsAdminUser()]