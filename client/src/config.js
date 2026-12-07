/* Client-side configuration. Edit values here or in client/.env. */

const env = import.meta.env;

export const appConfig = {
  name: env.VITE_APP_NAME || 'Apnivaa',
  serviceName: env.VITE_SERVICE_NAME || 'Document Assist',
  amount: 999,
  currency: 'INR',

  // Replace public/upi-qr.jpeg with your own UPI QR image if needed.
  // Set VITE_QR_PLACEHOLDER=true only while using a placeholder image.
  upiQrImage: env.VITE_UPI_QR_IMAGE || '/upi-qr.jpeg',
  qrIsPlaceholder: (env.VITE_QR_PLACEHOLDER ?? 'false') === 'true',
  documentLinkMinutes: Number(env.VITE_DOCUMENT_LINK_MINUTES || 15),

  // Optional UPI ID shown under the QR code.
  upiId: env.VITE_UPI_ID || '',

  supportEmail: env.VITE_SUPPORT_EMAIL || 'support@apnivaa.com',
  supportPhone: env.VITE_SUPPORT_PHONE || '',

  // Optional Cloudflare Turnstile site key. Leave blank to disable the widget.
  turnstileSiteKey: env.VITE_TURNSTILE_SITE_KEY || '',

  apiBaseUrl: env.VITE_API_BASE_URL || '/api',

  allowedDocumentExtensions: ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx'],
  maxDocumentMb: 10,
  maxScreenshotMb: 5,
  maxDocumentsPerUpload: 10,
  maxDocumentsTotal: 20,
};
