FROM python:3.11-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

RUN apt-get update \
    && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 poppler-utils \
    && rm -rf /var/lib/apt/lists/* \
    && addgroup --system ratvic \
    && adduser --system --ingroup ratvic ratvic

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

RUN chown -R ratvic:ratvic /app
USER ratvic

EXPOSE 8091
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8091", "--limit-concurrency", "16", "--timeout-keep-alive", "15"]
