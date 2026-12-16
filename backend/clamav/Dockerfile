FROM alpine:3.21
RUN apk add --no-cache clamav-daemon freshclam su-exec netcat-openbsd \
    && mkdir -p /run/clamav /var/lib/clamav /var/log/clamav \
    && chown -R clamav:clamav /run/clamav /var/lib/clamav /var/log/clamav
WORKDIR /opt/clamav
COPY clamd.conf /etc/clamav/clamd.conf
COPY freshclam.conf /etc/clamav/freshclam.conf
COPY start.sh /usr/local/bin/clamav-start
RUN chmod 0755 /usr/local/bin/clamav-start
EXPOSE 3310
ENTRYPOINT ["/usr/local/bin/clamav-start"]
