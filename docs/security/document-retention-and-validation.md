# Document retention and upload validation

- Customer delete is a soft delete: the row, file bytes, and audit history are retained.
- Active document lists and file downloads exclude archived records.
- Only workspace OWNER and ADMIN roles can archive a document; VIEWER and MEMBER cannot.
- Every archive action records a tenant-scoped audit event with actor and document metadata.
- Uploads enforce a 10 MiB limit, extension/MIME agreement, and server-side file-signature checks for PDF, PNG, and JPEG.
- This is format validation, not malware scanning. Malware scanning and OCR/content extraction are not enabled by this change.
- Account sign-in email verification remains governed by the existing authentication flow. Workspace business email receives syntax/disposable-domain validation; ownership verification via email OTP is not implemented here.
- Workspace archive remains a separate OWNER-only soft-archive operation; financial records and audit logs are retained.
