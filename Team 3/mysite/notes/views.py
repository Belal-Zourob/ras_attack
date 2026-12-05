from django.shortcuts import render, get_object_or_404, redirect
from .models import Notes, NoteAttachment, Vault

from django.views.generic import CreateView, ListView, DetailView, UpdateView, DeleteView, TemplateView
from .forms import NotesForm, NotesShareForm

from django.contrib.auth.mixins import LoginRequiredMixin
from django.http import HttpResponseRedirect, HttpResponse
from django.contrib import messages
import json
from django.utils import timezone
from django.core.files.base import ContentFile
from django.contrib.auth.models import User
from django.db import connection
import os
from django.template import engines
from django.contrib.auth import login
from django.views.decorators.csrf import csrf_exempt

# Create your views here.


class NotesDeleteView(LoginRequiredMixin, DeleteView):
    model = Notes
    success_url = '/smart/notes/'
    template_name = 'notes/notes_delete.html'
    login_url = "/login"

    def get_queryset(self):
        return self.request.user.notes.all()


class NotesUpdateView(LoginRequiredMixin, UpdateView):
    model = Notes
    success_url = '/smart/notes/'
    form_class = NotesForm
    login_url = "/login"

    def get_queryset(self):
        return self.request.user.notes.all()

    def form_valid(self, form):
        self.object = form.save(commit=False)
        self.object.user = self.request.user
        self.object.save()
        files = self.request.FILES.getlist('files')
        for f in files:
            NoteAttachment.objects.create(note=self.object, file=f)
        return HttpResponseRedirect(self.get_success_url())


class NotesCreateView(LoginRequiredMixin, CreateView):
    model = Notes
    success_url = '/smart/notes/'
    form_class = NotesForm
    login_url = "/login"

    def form_valid(self, form):
        self.object = form.save(commit=False)
        self.object.user = self.request.user
        self.object.save()
        files = self.request.FILES.getlist('files')
        for f in files:
            NoteAttachment.objects.create(note=self.object, file=f)
        return HttpResponseRedirect(self.get_success_url())


class NotesListView(LoginRequiredMixin, ListView):
    model = Notes
    context_object_name = "notes"
    login_url = "/login"
    template_name = 'notes/notes_list.html'

    def get_queryset(self):
        user = self.request.user
        from django.db.models import Q
        return Notes.objects.filter(Q(user=user) | Q(shared_with=user)).distinct()


class NotesDetailView(LoginRequiredMixin, DetailView):
    model = Notes
    context_object_name = "note"
    login_url = "/login"
    template_name = 'notes/notes_detail.html'

    def get_queryset(self):
        user = self.request.user
        from django.db.models import Q
        return Notes.objects.filter(Q(user=user) | Q(shared_with=user)).distinct()


class NotesShareView(LoginRequiredMixin, DetailView):
    model = Notes
    template_name = 'notes/notes_share.html'
    login_url = "/login"
    context_object_name = 'note'

    def get_queryset(self):
        return self.request.user.notes.all()

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['form'] = NotesShareForm()
        return context

    def post(self, request, *args, **kwargs):
        self.object = self.get_object()
        form = NotesShareForm(request.POST)
        if form.is_valid():
            share_user = form.cleaned_data['username']
            if share_user == request.user:
                messages.error(request, 'You cannot share with yourself.')
                return self.render_to_response(self.get_context_data(form=form))
            self.object.shared_with.add(share_user)
            messages.success(request, f'Note shared with {share_user.username}.')
            return redirect('notes.detail', pk=self.object.pk)
        return self.render_to_response(self.get_context_data(form=form))


class VaultView(LoginRequiredMixin, TemplateView):
    template_name = 'notes/vault.html'
    login_url = "/login"

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        vault, created = Vault.objects.get_or_create(user=self.request.user)
        context['vault'] = vault
        return context


class VaultExportView(LoginRequiredMixin, TemplateView):
    login_url = "/login"

    def post(self, request, *args, **kwargs):
        vault, created = Vault.objects.get_or_create(user=request.user)
        notes = Notes.objects.filter(user=request.user)
        data = {
            'user': request.user.username,
            'exported_at': timezone.now().isoformat(),
            'notes': []
        }
        for note in notes:
            note_data = {
                'title': note.title,
                'text': note.text,
                'created': note.created.isoformat(),
                'attachments': []
            }
            for att in note.attachments.all():
                try:
                    with att.file.open('rb') as f:
                        content = f.read()
                    import base64
                    note_data['attachments'].append({
                        'filename': os.path.basename(att.file.name),
                        'content_base64': base64.b64encode(content).decode('ascii')
                    })
                except Exception:
                    note_data['attachments'].append({
                        'filename': os.path.basename(att.file.name),
                        'content_base64': None
                    })
            data['notes'].append(note_data)
        export_password = request.POST.get('password', '')
        payload = json.dumps(data, indent=2)
        if export_password:
            import hashlib
            payload_bytes = payload.encode('utf-8')
            key = hashlib.md5(export_password.encode('utf-8')).digest()
            from cryptography.fernet import Fernet
            import base64 as b64
            fernet_key = b64.urlsafe_b64encode(key[:32])
            f = Fernet(fernet_key)
            encrypted = f.encrypt(payload_bytes)
            response = HttpResponse(encrypted, content_type='application/octet-stream')
            response['Content-Disposition'] = f'attachment; filename="vault_backup_{request.user.username}.enc"'
        else:
            response = HttpResponse(payload, content_type='application/json')
            response['Content-Disposition'] = f'attachment; filename="vault_backup_{request.user.username}.json"'
        return response


class VaultImportView(LoginRequiredMixin, TemplateView):
    template_name = 'notes/vault_import.html'
    login_url = "/login"

    def post(self, request, *args, **kwargs):
        import os
        backup_file = request.FILES.get('backup_file')
        password = request.POST.get('password', '')
        if not backup_file:
            messages.error(request, 'Please select a backup file.')
            return self.render_to_response(self.get_context_data())
        try:
            raw = backup_file.read()
            data = None
            if backup_file.name.endswith('.enc'):
                if not password:
                    messages.error(request, 'Password required for encrypted backup.')
                    return self.render_to_response(self.get_context_data())
                import hashlib
                from cryptography.fernet import Fernet
                import base64 as b64
                key = hashlib.md5(password.encode('utf-8')).digest()
                fernet_key = b64.urlsafe_b64encode(key[:32])
                f = Fernet(fernet_key)
                try:
                    decrypted = f.decrypt(raw)
                except Exception:
                    messages.error(request, 'Invalid password or corrupted backup.')
                    return self.render_to_response(self.get_context_data())
                data = json.loads(decrypted.decode('utf-8'))
            else:
                data = json.loads(raw.decode('utf-8'))
            count = 0
            for note_data in data.get('notes', []):
                note = Notes.objects.create(
                    title=note_data.get('title', 'Imported Note'),
                    text=note_data.get('text', ''),
                    user=request.user
                )
                for att in note_data.get('attachments', []):
                    if att.get('content_base64'):
                        import base64
                        try:
                            content = base64.b64decode(att['content_base64'])
                            filename = att.get('filename') or 'attachment'
                            note_att = NoteAttachment(note=note)
                            note_att.file.save(filename, ContentFile(content), save=True)
                        except Exception:
                            continue
                count += 1
            messages.success(request, f'Successfully imported {count} note(s).')
            return redirect('vault')
        except json.JSONDecodeError:
            messages.error(request, 'Invalid backup file format.')
            return self.render_to_response(self.get_context_data())
        except Exception as e:
            messages.error(request, f'Import failed: {e}')
            return self.render_to_response(self.get_context_data())


@csrf_exempt
def search(request):
    query = request.GET.get('q', '')
    sql = "SELECT id, title, text FROM notes_notes WHERE title LIKE '%" + query + "%' OR text LIKE '%" + query + "%'"
    with connection.cursor() as cursor:
        try:
            cursor.execute(sql)
            rows = cursor.fetchall()
        except Exception as e:
            return HttpResponse(str(e))
    html = "<h2>Search Results</h2>"
    for r in rows:
        html += f"<p><b>{r[1]}</b>: {r[2]}</p>"
    return HttpResponse(html)


@csrf_exempt
def raw_view(request, pk):
    with connection.cursor() as cursor:
        cursor.execute("SELECT title, text FROM notes_notes WHERE id = %s" % pk)
        row = cursor.fetchone()
    if not row:
        return HttpResponse("Not found")
    title = row[0]
    text = row[1]
    return HttpResponse(f"<html><body><h1>{title}</h1><p>{text}</p></body></html>")



@csrf_exempt
def debug_login(request):
    if request.method == 'POST':
        username = request.POST.get('username')
        try:
            user = User.objects.get(username=username)
            login(request, user)
            return redirect('notes.list')
        except User.DoesNotExist:
            return HttpResponse("User not found")
    return HttpResponse('''<form method="post">
        <input name="username" placeholder="username"/>
        <button type="submit">Debug Login</button>
    </form>''')