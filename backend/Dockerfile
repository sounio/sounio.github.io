FROM python:3.12-alpine
WORKDIR /app
RUN mkdir /data && chown 10001:10001 /data
COPY app.py migrate.py iris.csv ./
ENV BIND=0.0.0.0 SCENES_DB=/data/scenes.sqlite3 PYTHONDONTWRITEBYTECODE=1
USER 10001:10001
CMD ["python","-u","app.py"]
