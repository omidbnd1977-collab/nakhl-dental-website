# Nakhl Clinic Portal — demonstration only

This isolated preview is intentionally **not suitable for real patient data**. It accepts only the three predefined fictional patient identities. The OPG image is a schematic sample, not a medical image. All data is in an in-memory SQLite database, is isolated by a signed-by-random-token browser session and can be lost when the service restarts. The doctor demo login is explicitly not real authentication. Demo requests never send SMS or accept file uploads.

## Run
Node 22.13+ (Node 24 recommended): `npm start`; run the end-to-end API test with `npm test`. Render should deploy this directory as a free demonstration web service with `PORTAL_MODE=demo`, `NODE_VERSION=22.16.0`, `npm ci`, `npm start`, and `/healthz`.

## Demonstrated workflows
- Synthetic patient selection, simulated mobile verification (123456), sample OPG attachment, consent, consultation or online booking.
- Isolated patient records, consultation status and OPG reference; doctor-side appointment registration.
- Calendar batch creation by date, opening, closing and appointment duration; transaction and unique-index guard against overlapping appointment booking.
- Appointment cancellation/completion; audit trail; periodic dashboard refresh.
- Provider-neutral notification outbox event types: consultation_received, appointment_confirmed, appointment_cancelled. Status is always simulated. No secrets or provider credentials are included.

## Before live use (not implemented or approved)
A separate reviewed production implementation is necessary. Set up a suitable persistent database, private medical-file object storage, backups and restoration tests, retention/deletion policy and access logging. Confirm hosting/data residency and privacy obligations with the clinic's responsible professionals. Implement physician identity and multi-factor authentication, patient verification with an approved SMS provider, authorization per record, encrypted PII/medical files, upload validation and malware scanning, rate limits, privacy consent, reliable notification outbox with retry and provider delivery status, and clinical workflow acceptance testing. Verify the provider's API, sender number, tokens, templates, and delivery before connecting; never put API keys in GitHub or public JavaScript. Production must block booking before provider/identity/storage are configured. The current demo refuses to start in non-demo mode by design.
