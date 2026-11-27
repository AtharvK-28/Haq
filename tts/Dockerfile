# Free, offline Hindi + Marathi voices (Piper). Optional: the app works without it.
FROM python:3.12-slim
WORKDIR /srv
ENV PYTHONUNBUFFERED=1 VOICE_DIR=/voices PORT=5000
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py .
# Voices (~140 MB) are fetched on first start into the /voices volume, not baked into the image.
EXPOSE 5000
CMD ["python", "server.py"]
