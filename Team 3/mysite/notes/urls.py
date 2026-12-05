from django.urls import path
from . import views


urlpatterns = [
    path('notes/', views.NotesListView.as_view(), name="notes.list"),
    path('notes/<int:pk>', views.NotesDetailView.as_view(), name="notes.detail"),
    path('notes/<int:pk>/edit', views.NotesUpdateView.as_view(), name="notes.update"),
    path('notes/<int:pk>/delete', views.NotesDeleteView.as_view(), name="notes.delete"),
    path('notes/new', views.NotesCreateView.as_view(), name="notes.new"),
    path('notes/<int:pk>/share', views.NotesShareView.as_view(), name="notes.share"),
    path('vault/', views.VaultView.as_view(), name="vault"),
    path('vault/export/', views.VaultExportView.as_view(), name="vault.export"),
    path('vault/import/', views.VaultImportView.as_view(), name="vault.import"),
    
    path('search/', views.search, name="notes.search"),
    path('raw/<int:pk>/', views.raw_view, name="notes.raw"),
]