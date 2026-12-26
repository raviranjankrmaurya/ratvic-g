FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8091 \
    OMP_NUM_THREADS=1 \
    MALLOC_ARENA_MAX=2

RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 poppler-utils \
    && rm -rf /var/lib/apt/lists/* \
    && addgroup --system ratvic \
    && adduser --system --ingroup ratvic ratvic

COPY requirements.txt ./
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch torchvision \
    && pip install --no-cache-dir -r requirements.txt

COPY app ./app

RUN chown -R ratvic:ratvic /app
USER ratvic

EXPOSE 8091

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD ["python3", "-c", "import os, urllib.request; p = os.getenv('PORT', '8091'); urllib.request.urlopen(f'http://127.0.0.1:{p}/health/live', timeout=3)"]

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8091} --limit-concurrency 16 --timeout-keep-alive 15"]
