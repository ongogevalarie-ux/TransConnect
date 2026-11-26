
from django.urls import path
from .views import SearchView, FeaturedRoutesView
from .assistant_views import AITravelAssistantView

urlpatterns = [
    path('', SearchView.as_view(), name='search'),
    path('featured/', FeaturedRoutesView.as_view(), name='featured-routes'),
    path('assistant/', AITravelAssistantView.as_view(), name='ai-travel-assistant'),
]
