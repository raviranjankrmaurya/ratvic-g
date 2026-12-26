FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8092

RUN addgroup --system ratvic \
    && adduser --system --ingroup ratvic ratvic

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

RUN chown -R ratvic:ratvic /app
USER ratvic

EXPOSE 8092

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD ["python3", "-c", "import os, urllib.request; p = os.getenv('PORT', '8092'); urllib.request.urlopen(f'http://127.0.0.1:{p}/health/live', timeout=3)"]

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8092} --limit-concurrency 32 --timeout-keep-alive 15"]
