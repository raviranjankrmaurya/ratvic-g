# Official ClamAV image in an isolated Render Private Service.
# The backend reaches clamd over Render's private network on TCP 3310.
FROM clamav/clamav:stable

ENV CLAMAV_NO_CLAMD=false \
    CLAMAV_NO_FRESHCLAMD=false \
    CLAMAV_NO_MILTERD=true \
    CLAMD_STARTUP_TIMEOUT=1800

EXPOSE 3310
