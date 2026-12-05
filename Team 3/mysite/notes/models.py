from django.db import models
from django.contrib.auth.models import User
import os


# Create your models here.
class Notes(models.Model):
    title = models.CharField(max_length=200)
    text = models.TextField()
    created = models.DateTimeField(auto_now_add=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='notes')
    shared_with = models.ManyToManyField(User, blank=True, related_name='shared_notes')

    def __str__(self):
        return self.title


def attachment_upload_path(instance, filename):
    # Store files under media/notes/<note_id>/<filename>
    return f'notes/{instance.note_id}/{filename}'


class NoteAttachment(models.Model):
    note = models.ForeignKey(Notes, on_delete=models.CASCADE, related_name='attachments')
    file = models.FileField(upload_to=attachment_upload_path)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return os.path.basename(self.file.name)


class Vault(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='vault')
    created_at = models.DateTimeField(auto_now_add=True)
    password_hash = models.CharField(max_length=128, blank=True)

    def __str__(self):
        return f"{self.user.username}'s vault"