FROM ghcr.io/berriai/litellm:main-v1.63.11-stable

WORKDIR /app
ENV HOME=/tmp \
    TMPDIR=/tmp \
    PORT=4000

COPY config.yaml /app/config.yaml

RUN (id -u ratvic >/dev/null 2>&1 || useradd --system --no-create-home ratvic 2>/dev/null || adduser -S -H ratvic) \
    && chmod 0644 /app/config.yaml \
    && chown -R ratvic /app

USER ratvic
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD ["python3", "-c", "import os, urllib.request; p = os.getenv('PORT', '4000'); urllib.request.urlopen(f'http://127.0.0.1:{p}/health/liveliness', timeout=3)"]

ENTRYPOINT []
CMD ["sh", "-c", "exec litellm --config /app/config.yaml --host 0.0.0.0 --port ${PORT:-4000}"]
