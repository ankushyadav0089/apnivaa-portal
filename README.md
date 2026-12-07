# Apnivaa — QR Payment & Document Upload

A complete, mobile-first website for a fixed **₹999 UPI payment** followed by
**private document upload**. Customers never create accounts. The owner gets a
key-protected document console with short-lived, signed download links.

- **Home** — explains the flow and the manual verification policy
- **Payment & QR** — the same UPI QR for every customer, UTR entry and payment screenshot
- **Document Upload** — name/mobile/email + multiple documents with upload progress
- **Submission Success** — unique Submission ID, honest verification status and next steps
- **Document access (`/manage`)** — private, operator-key-only list of submissions with expiring links to screenshots and documents

Repo: <https://github.com/ankushyadav0089/apnivaa-portal>

## Payment policy (important)

This app **does not claim that a UTR or screenshot verifies a payment**. There is
no payment gateway webhook, so every submission starts with:

```text
payment_status = 'unverified'
documents_status = 'pending' (then 'received' after documents are uploaded)
```

The customer sees **“Payment verification is pending”** on both the upload and
success pages. A team member verifies the UTR and screenshot against the bank
statement, then updates the status manually (see below).

If you need **automatic unlocking**, integrate a gateway such as Razorpay or
Cashfree with signed webhooks. Do not treat a UTR as verified proof.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19 + Vite, React Router, Axios |
| Backend | Node.js + Express |
| Database | PostgreSQL |
| File storage | Private S3-compatible bucket in production; private local folder in development |
| Upload validation | Multer + magic-byte checks (`file-type`) |
| Spam protection | Per-IP rate limits, honeypot, minimum form time, optional Cloudflare Turnstile |

## Quick start (this machine)

Prerequisites: **Node.js 20+** and **PostgreSQL 14+** (or Docker/managed Postgres).

```bash
cd qr-payment-portal
npm install
npm run local:db:init     # creates a private dev cluster on port 55432
npm run dev               # API on :4000, web on :5173
```

Open **http://127.0.0.1:5173**.

`npm run local:db:init`:

- creates a separate PostgreSQL cluster in `.data/pg` on port `55432`
- creates the `qr_portal` database and applies `db/schema.sql`
- writes a development `server/.env` if one does not exist
- does not touch any existing PostgreSQL installation or database

Useful local database commands:

```bash
npm run local:db:start
npm run local:db:stop
npm run local:db:status
```

To use an existing PostgreSQL server instead, copy `.env.example` to
`server/.env`, set `DATABASE_URL`, and run:

```bash
npm run db:init
```

## Add your UPI QR code

The supplied QR image `C:\PYMT QR.jpeg` is already installed at:

```text
client/public/upi-qr.jpeg
```

and `client/.env` points to it with the placeholder warning disabled:

```env
VITE_UPI_QR_IMAGE=/upi-qr.jpeg
VITE_QR_PLACEHOLDER=false
```

To change it later:

1. Replace `client/public/upi-qr.jpeg` with your own QR image (keep the same name), or add a new image and update `VITE_UPI_QR_IMAGE` in `client/.env`.
2. Set `VITE_UPI_ID` if you want the UPI ID shown under the QR (optional).
3. Rebuild the client: `npm run build`.
4. Keep `VITE_QR_PLACEHOLDER=true` while using a dummy image. The payment page will show a warning and will not look live.

The same image is displayed to every customer. The amount is fixed at ₹999 in
both the UI and the server/database (`amount_paise = 99900`).

> The QR image should collect **exactly ₹999** in your UPI app. If your QR is a
> plain “pay any amount” QR, the customer must enter ₹999 manually and the
> verifier must confirm the amount.

## Configuration

### Server (`server/.env`)

| Variable | Purpose |
| --- | --- |
| `PORT` | API port, default `4000` |
| `DATABASE_URL` | PostgreSQL connection string |
| `DATABASE_SSL` | `true` for managed providers that require TLS |
| `CLIENT_ORIGIN` | Comma-separated allowed browser origins |
| `TRUST_PROXY` | Set to `1` behind a trusted reverse proxy |
| `STORAGE_DRIVER` | `local` for development, `s3` in production |
| `LOCAL_STORAGE_DIR` | Private local folder used only when driver is `local` |
| `S3_BUCKET`, `S3_REGION` | Private bucket and region |
| `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Optional if using an IAM role |
| `S3_ENDPOINT`, `S3_FORCE_PATH_STYLE` | For R2, B2, MinIO and other S3-compatible providers |
| `S3_SERVER_SIDE_ENCRYPTION` | `AES256` for AWS S3; leave blank if unsupported |
| `IP_HASH_SECRET` | HMAC secret used to hash visitor IPs (32+ random chars) |
| `MAX_SCREENSHOT_MB` | Payment screenshot limit, default `5` |
| `MAX_DOCUMENT_MB` | Per-document limit, default `10` |
| `MAX_DOCUMENTS_PER_SUBMISSION` | Total per submission, default `20` |
| `MAX_DOCUMENTS_PER_REQUEST` | Per upload request, default `10` |
| `PAYMENT_RATE_LIMIT_PER_HOUR` | Payment attempts per IP, default `5` |
| `UPLOAD_RATE_LIMIT_PER_HOUR` | Document uploads per IP, default `30` |
| `TURNSTILE_SECRET_KEY` | Optional Cloudflare Turnstile secret |
| `SERVE_CLIENT` | `true` to serve the built React app from Express |
| `OPERATOR_KEY` | Secret key that unlocks `/manage`. Leave blank to disable the console |
| `DOCUMENT_LINK_TTL_SECONDS` | Lifetime of a signed document link, default `900` (15 min) |
| `DOCUMENT_LINK_SECRET` | Optional signing secret; defaults to `IP_HASH_SECRET` |

### Client (`client/.env`)

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE_URL` | API base path, default `/api` |
| `VITE_UPI_QR_IMAGE` | QR image path |
| `VITE_QR_PLACEHOLDER` | `true` shows the “Demo QR” warning |
| `VITE_UPI_ID` | Optional UPI ID displayed under the QR |
| `VITE_APP_NAME`, `VITE_SERVICE_NAME` | Branding |
| `VITE_SUPPORT_EMAIL`, `VITE_SUPPORT_PHONE` | Footer/support links |
| `VITE_TURNSTILE_SITE_KEY` | Optional Turnstile site key |

If Turnstile is enabled, set **both** the site key and secret key; otherwise the
server will reject submissions because no captcha token is present.

## Owner document access (`/manage`)

Customers cannot see other submissions and there is no customer login. The
owner opens:

```text
https://your-domain/manage
```

and enters the **`OPERATOR_KEY`** set on the server. The key is sent in an
`X-Operator-Key` header, never in the URL, and is stored only in the browser
tab's `sessionStorage`.

For every submission the console shows:

- name, mobile, email, UTR, amount, dates and verification status
- **Open link** / **Copy link** for the payment screenshot and every document
- **Mark verified / rejected** with an optional verification note

The download links are **signed HMAC URLs that expire after 15 minutes** by
default (`DOCUMENT_LINK_TTL_SECONDS`). Files are streamed from private storage
with `Content-Disposition: attachment`; the bucket/folder is never public. If a
link leaks, it dies on its own. Open the submission again to generate a fresh
link. `/manage` is also excluded in `robots.txt` and sends `noindex` headers.

Set a long random key in production:

```bash
node -e "console.log('apv_' + require('crypto').randomBytes(24).toString('base64url'))"
```

### Command-line fallback

If you prefer the terminal, the same files can be downloaded with:

```bash
npm run verify:download -- APV-261207-QKURXJ
```

This writes the proof and documents to `server/downloads/<submission-id>/`.

### Check the bank statement, then mark the result

Match the UTR, amount (₹999) and date. Do not rely on the screenshot alone. Use
the buttons in `/manage`, or SQL:

```bash
psql "$DATABASE_URL" -c "
  UPDATE submissions
  SET payment_status = 'verified',
      verified_at = now(),
      verification_note = 'Matched bank statement'
  WHERE public_id = 'APV-261207-QKURXJ';
"
```

For a rejection, use `payment_status = 'rejected'` and a clear
`verification_note`. The success page shows the updated state when the customer
refreshes it.

Useful SQL:

```sql
-- Submissions awaiting verification
SELECT public_id, full_name, mobile, utr_number, created_at
FROM submissions
WHERE payment_status = 'unverified'
ORDER BY created_at;

-- One submission with its documents
SELECT s.*, d.original_name, d.mime_type, d.size_bytes
FROM submissions s
LEFT JOIN documents d ON d.submission_id = s.id
WHERE s.public_id = 'APV-261207-QKURXJ';
```

## Production deployment

### 1. PostgreSQL

Use a managed PostgreSQL database with TLS. Run the schema once:

```bash
DATABASE_URL="postgres://..." DATABASE_SSL=true npm run db:init
```

Set `DATABASE_SSL=true` if your provider requires TLS.

### 2. Private S3 bucket

Use **AWS S3**, **Cloudflare R2**, **Backblaze B2** or another S3-compatible
bucket. Keep the bucket **private**:

- enable **Block Public Access**
- do not add a public bucket policy
- do not enable static website hosting
- enable default encryption
- give the app only `PutObject`, `GetObject`, `DeleteObject` for that bucket

AWS example:

```bash
aws s3api create-bucket --bucket your-private-bucket --region ap-south-1 \
  --create-bucket-configuration LocationConstraint=ap-south-1
aws s3api put-public-access-block --bucket your-private-bucket \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

Set:

```env
NODE_ENV=production
STORAGE_DRIVER=s3
S3_BUCKET=your-private-bucket
S3_REGION=ap-south-1
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_SERVER_SIDE_ENCRYPTION=AES256
```

For Cloudflare R2: set the R2 S3 endpoint, `S3_REGION=auto`, and leave
`S3_SERVER_SIDE_ENCRYPTION` blank if your provider does not support the SSE
header.

### 3. Run the app

Single-service deployment (Express serves the API and the built React app):

```bash
npm run build
SERVE_CLIENT=true NODE_ENV=production npm start
```

The app is then available on `http://localhost:4000`. Put it behind HTTPS
(nginx/Caddy/Render/Railway/Fly.io). If a reverse proxy is used, set
`TRUST_PROXY=1`.

Docker is also supported:

```bash
docker build -t apnivaa-portal .
docker run --env-file server.env -p 4000:4000 apnivaa-portal
```

The image builds the client and serves it from the API server. Provide all
production environment variables at runtime.

### 4. If hosting the frontend separately

Build with `npm run build` and deploy `client/dist`. Set
`VITE_API_BASE_URL` to the API URL, configure CORS with the frontend origin, and
add an SPA fallback rewrite to `index.html`.

## Security measures

- Payment screenshots and documents are **never served from a public URL**
- Owner file access uses HMAC-signed links that expire after 15 minutes and require the `OPERATOR_KEY`
- Private S3 keys are random UUIDs; original filenames are sanitized and kept only in the database
- File type is verified from **magic bytes**, not just the browser MIME type or extension
- PDF, JPG, PNG, DOC and DOCX only; per-file and total size limits
- Document uploads require a secret upload token returned once after payment submission
- Tokens are stored as SHA-256 hashes, not plaintext
- PostgreSQL access is parameterized
- Helmet security headers and a strict CSP when serving the client
- CORS is restricted to configured origins
- Per-IP rate limits on payment, document upload and status endpoints
- Honeypot field + minimum form completion time
- Optional Cloudflare Turnstile verification
- Visitor IPs are HMAC-hashed before storage
- UTR numbers are unique, preventing duplicate proof claims
- `payment_status` and `amount_paise` are constrained in the database

## API

All endpoints are under `/api`.

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | — | Database health check |
| `POST` | `/submissions/payment` | rate limit + anti-spam | Create submission, upload screenshot, return Submission ID + upload token |
| `POST` | `/submissions/:id/documents` | `X-Upload-Token` | Upload one or more documents |
| `GET` | `/submissions/:id` | `X-Upload-Token` | Read status and document metadata (no file URLs) |
| `GET` | `/manage/submissions` | `X-Operator-Key` | Owner-only list of submissions |
| `GET` | `/manage/submissions/:id` | `X-Operator-Key` | Owner-only detail with signed file links |
| `PATCH` | `/manage/submissions/:id` | `X-Operator-Key` | Mark payment verified/rejected with a note |
| `GET` | `/files/:kind/:id` | Signed URL | Stream a private file; link expires |

There is deliberately **no public document listing** and **no customer account
API**. The only file access path is an expiring signed URL created from the
operator console.

## What is stored

`submissions`:
public ID, token hash, name, mobile, optional email, UTR, fixed amount,
payment proof storage key/name/type/size, payment status, document status,
hashed IP, user agent, timestamps and verification metadata.

`documents`:
submission reference, sanitized original name, private storage key, verified MIME,
size and timestamp.

## Tests

```bash
npm test
```

Unit tests cover mobile/UTR normalization, field validation, anti-spam checks,
submission ID generation, token hashing, magic-byte validation for PNG/JPG/PDF/
DOCX/DOC, rejection of fake/oversized files, and filename sanitization.

The full flow was also verified end to end: payment proof → document upload →
success page → private CLI download → manual verification update.

## Limits and next steps

- **Manual verification is the intended flow.** Add a gateway webhook if you want automatic unlocking.
- **No malware scanner is included.** For high-risk document traffic, scan uploads with ClamAV or a cloud malware scanning service before accepting.
- **Rate limiting is in-memory.** For multi-instance deployments, use a shared store such as Redis.
- **No data-retention automation is included.** Add a scheduled cleanup policy if documents should expire.
- **No customer accounts.** Upload access is tied to the browser session token; the Submission ID + support contact is the recovery path.
- **The owner console is key-based, not a full admin panel.** There are no roles, audit log or team invites. Verification is done in `/manage` or with the CLI/SQL steps above.
