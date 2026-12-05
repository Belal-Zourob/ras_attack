How to use:

1) create a virtual environment:
	`$ python3 -m venv env`
2) activate virtual environment:
	`source env/bin/activate`
3) pip install -r requirements.txt

4) set the .env file:
	`SECRET_KEY=dummy-key
	  DEBUG=False
	  DJANGO_ALLOWED_HOSTS=localhost`
5) run:
	`sudo docker build --no-cache -t django-docker .`
	`sudo docker run --rm --env-file mysite/.env -p 127.0.0.1:8000:8000 django-docker`
