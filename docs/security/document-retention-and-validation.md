# Document retention and upload security

## Retention
- Customer delete is a tenant-scoped soft delete: the document row, object key, source bytes, and audit history are retained.
- Active lists and downloads exclude archived documents.
- OWNER/ADMIN can list archived documents and restore them. Permanent object purge is deliberately not exposed in the customer portal.
- Restoring a document does not re-upload or duplicate the stored file.

## Upload validation
- Enforces a 10 MiB limit, allowed PDF/PNG/JPEG extension and MIME agreement, and server-side magic-byte checks.
- When Neon Object Storage is configured, the backend writes source bytes to a private S3-compatible bucket and stores only metadata in PostgreSQL. Legacy BYTEA rows remain readable.
- ClamAV runs outside the backend on a customer-managed scanner host. The backend's Cloudflare Access TCP client connects to the protected scanner hostname and exposes only a loopback listener at 127.0.0.1:3310. No public ClamAV port is opened. RATVIC_MALWARE_SCAN_REQUIRED=true keeps uploads fail-closed if the scanner or tunnel is unavailable.

## Extraction and email verification
- New uploads are marked PENDING_EXTRACTION. No OCR output or invoice/PO fields are fabricated. An OCR/extraction worker/provider integration is still required before status can become EXTRACTED.
- Account email ownership remains handled by the existing account verification workflow.
- Workspace business email currently receives syntax/domain and disposable-domain checks only. Ownership OTP confirmation for the business email is not yet implemented; do not treat it as verified.

## Deployment requirements
- Neon storage environment variables: NEON_OBJECT_STORAGE_ENDPOINT, NEON_OBJECT_STORAGE_REGION, NEON_OBJECT_STORAGE_BUCKET, NEON_OBJECT_STORAGE_ACCESS_KEY, NEON_OBJECT_STORAGE_SECRET_KEY.
- ClamAV environment variables: RATVIC_CLAMAV_HOST=127.0.0.1, RATVIC_CLAMAV_PORT=3310, RATVIC_CLAMAV_TIMEOUT_MS, RATVIC_CLAMAV_TUNNEL_HOSTNAME, RATVIC_CLAMAV_ACCESS_CLIENT_ID, RATVIC_CLAMAV_ACCESS_CLIENT_SECRET, RATVIC_MALWARE_SCAN_REQUIRED=true.
- Keep storage, tunnel, and Access Service Token credentials server-side in Render secret environment settings. Never expose them to browser code or commit them.
- ClamAV no longer shares the backend container's memory. The scanner host must remain online; a disconnected scanner causes uploads to fail closed. The current bridge uses one configured scanner endpoint and does not yet provide per-organization scanner enrollment/routing. CI does not prove live Neon credentials, bucket permissions, Cloudflare Access policy, or scanner connectivity. Run environment-backed smoke tests before enabling production uploads.
