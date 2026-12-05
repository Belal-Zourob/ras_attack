from django import forms
from django.contrib.auth.models import User
from .models import Notes


class MultipleFileInput(forms.ClearableFileInput):
    allow_multiple_selected = True


class MultipleFileField(forms.FileField):
    def __init__(self, *args, **kwargs):
        kwargs.setdefault("widget", MultipleFileInput())
        super().__init__(*args, **kwargs)

    def clean(self, data, initial=None):
        single_file_clean = super().clean
        if isinstance(data, (list, tuple)):
            result = [single_file_clean(d, initial) for d in data]
        else:
            result = single_file_clean(data, initial)
            if result:
                result = [result]
            else:
                result = []
        return result


class NotesForm(forms.ModelForm):
    files = MultipleFileField(
        widget=MultipleFileInput(attrs={'class': 'form-control my-3'}),
        required=False,
        label='Attach files'
    )

    class Meta:
        model = Notes
        fields = ('title', 'text')
        widgets = {
            'title': forms.TextInput(attrs={'class': 'form-control my-3'}),
            'text': forms.Textarea(attrs={'class': 'form-control my-3'})
        }
        labels = {
            'text': 'Write your thoughts'
        }
'''
    def clean_title(self):
        title = self.cleaned_data['title']
        if 'Django' not in title:
            raise forms.ValidationError('We only accept notes about Django')
        return title
'''


class NotesShareForm(forms.Form):
    username = forms.CharField(
        max_length=150,
        label='Share with user',
        widget=forms.TextInput(attrs={'class': 'form-control', 'placeholder': 'Enter username'})
    )

    def clean_username(self):
        username = self.cleaned_data['username']
        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            raise forms.ValidationError('User does not exist')
        return user