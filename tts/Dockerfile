# Free, offline Hindi + Marathi voices (Piper). Optional: the app works without it.
FROM python:3.12-slim
WORKDIR /srv
ENV PYTHONUNBUFFERED=1 VOICE_DIR=/voices PORT=5000
COPY requirements.txt .
# Never fatal: if PyPI is slow or blocked, the image still builds, so the app still starts (browser voice).
RUN timeout 900 pip install --no-cache-dir -r requirements.txt || echo "piper not installed: the app will use browser voices"
COPY server.py .
# Voices (~140 MB) are fetched on first start into the /voices volume, not baked into the image.
EXPOSE 5000
CMD ["python", "server.py"]
