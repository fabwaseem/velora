# Email & storage providers

## Email

`EmailProvider` interface (`apps/api/src/infra/mail/`):
`send({ to, subject, html, text? })`. Mail is sent asynchronously through the
BullMQ `mail` queue (`QueueService.enqueueMail`), so request handlers never
block on delivery. Order events also create in-app `Notification` records
via the `notifications` queue.

Providers:

- **`console` (default, dev)** — logs the message via the structured logger.
  Set `EMAIL_PROVIDER=console`.
- **`smtp` (skeleton)** — `SmtpEmailProvider` carries the SMTP-shaped config
  (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`) but no
  transport is bundled in this build; `send()` throws a clear "not
  configured" error so a misconfigured deploy fails loudly instead of
  silently dropping mail. To productionize: add a transport (e.g.
  `nodemailer`) inside `SmtpEmailProvider.send()` — nothing else changes.

Better Auth verification/reset emails route through the same provider
(verification is config-ready; `requireEmailVerification` is off for dev so
seeded demo accounts can sign in immediately — turn it on together with a
real mail provider for production).

## Storage

`StorageProvider` interface (`apps/api/src/infra/storage/`):
`put(key, body) → url`, `getUrl(key)`.

- **`url` (default)** — `UrlPassthroughStorageProvider`: product images stay
  remote URLs (the catalogue uses Unsplash URLs end-to-end); `getUrl`
  returns http(s) keys unchanged and prefixes relative keys with
  `${WEB_ORIGIN}/uploads/`.
- The BullMQ `images` queue is registered with a placeholder processor seam
  for a future image pipeline (resize/variants) — product imagery does not
  depend on it today.

To add S3/R2 later: implement `StorageProvider` with the bucket SDK and
select it via `STORAGE_PROVIDER`; call sites don't change.
