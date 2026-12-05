from django.shortcuts import render, redirect
from django.http import HttpResponse

from django.views.generic import TemplateView, CreateView
from django.contrib.auth.mixins import LoginRequiredMixin

from django.contrib.auth.views import LoginView, LogoutView
from django.contrib.auth.forms import UserCreationForm
from django.contrib.auth.signals import user_logged_in
from django.dispatch import receiver

from notes.models import Vault
from django.contrib.auth import login, authenticate
from django.contrib.auth.models import User
from django.views.decorators.csrf import csrf_exempt


# Create vault for users created via OIDC or any other auth
@receiver(user_logged_in)
def create_user_vault(sender, request, user, **kwargs):
    Vault.objects.get_or_create(user=user)


# Create your views here.


class SignupView(CreateView):
    form_class = UserCreationForm
    template_name = 'home/register.html'
    success_url = '/smart/notes'

    def get(self, request, *args, **kwargs):
        if self.request.user.is_authenticated:
            return redirect('notes.list')
        return super().get(request, *args, **kwargs)

    def form_valid(self, form):
        response = super().form_valid(form)
        # Create a personal vault for the new user
        Vault.objects.get_or_create(user=self.object)
        return response

class LoginInterfaceView(LoginView):
    template_name = 'home/login.html'


class LogoutInterfaceView(LogoutView):
   template_name = 'home/logout.html'

class HomeView(TemplateView):
    template_name = 'home/welcome.html'


from django.views.decorators.csrf import csrf_exempt

@csrf_exempt
def debug_login(request):
    if request.method == 'POST':
        username = request.POST.get('username')
        try:
            user = User.objects.get(username=username)
            # Specify backend to avoid ambiguity
            user.backend = 'django.contrib.auth.backends.ModelBackend'
            login(request, user, backend=user.backend)
            return redirect('notes.list')
        except User.DoesNotExist:
            return HttpResponse("User not found")
    return HttpResponse('''<form method="post" action="">
        <input name="username" placeholder="username"/>
        <button type="submit">Debug Login</button>
    </form>''')


