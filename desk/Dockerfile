FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir --only-binary=:all: -r requirements.txt && mkdir /data && chown 10001:10001 /data
COPY desk.py ./
COPY templates templates
COPY static static
ENV PYTHONDONTWRITEBYTECODE=1 DESK_DB=/data/desk.sqlite
USER 10001:10001
CMD ["gunicorn","--bind=0.0.0.0:8080","--no-control-socket","--workers=1","--threads=3","--timeout=40","desk:app"]
