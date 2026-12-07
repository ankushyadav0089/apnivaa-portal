import { Link } from 'react-router-dom';
import { appConfig } from '../config';
import {
  IconCheck,
  IconChevronDown,
  IconClock,
  IconFile,
  IconLock,
  IconQr,
  IconShield,
  IconSparkle,
  IconUpload,
  IconUser,
} from '../components/Icons';

const FAQS = [
  {
    q: 'Is my payment verified automatically?',
    a: 'No. This website does not use a payment gateway and does not pretend that a UTR verifies a payment. Your UTR and screenshot are saved as payment proof and marked "verification pending". Our team checks them manually before processing.',
  },
  {
    q: 'What happens after I scan the QR code?',
    a: `Pay exactly ₹${appConfig.amount} using any UPI app. Then enter the UTR / transaction ID from the payment success screen and upload a screenshot. Keep the screenshot clear enough to read the amount, date and UTR.`,
  },
  {
    q: 'Which documents can I upload?',
    a: 'PDF, JPG, PNG, DOC and DOCX. You can upload multiple files. Each document can be up to 10 MB, and you can add up to 20 documents per submission.',
  },
  {
    q: 'Do I need to create an account?',
    a: 'No. There is no signup, login or dashboard. You receive a unique Submission ID that you should save for support. Your upload access is tied to the private session in your browser.',
  },
  {
    q: 'Are my documents public?',
    a: 'No. Documents are stored in private storage and are never served from a public URL. Only the authorised verification team can access them.',
  },
  {
    q: 'What if I enter the wrong UTR?',
    a: 'Contact support with your Submission ID and mobile number as soon as possible. Do not submit a second payment just to correct a typo.',
  },
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">
              <IconSparkle size={15} /> Simple UPI + secure upload
            </span>
            <h1>
              Pay <span className="text-blue">₹{appConfig.amount}</span>. Upload
              your documents. <span className="highlight">Done.</span>
            </h1>
            <p className="hero-lead">
              No account. No dashboard. Just scan the UPI QR, submit your payment
              proof, and upload the documents you need us to process.
            </p>
            <div className="hero-actions">
              <Link to="/payment" className="btn btn-primary btn-lg">
                Start payment
                <span className="btn-arrow">→</span>
              </Link>
              <a href="#how-it-works" className="btn btn-ghost btn-lg">
                See how it works
              </a>
            </div>
            <ul className="trust-list">
              <li>
                <IconLock size={17} /> Private file storage
              </li>
              <li>
                <IconUser size={17} /> No account needed
              </li>
              <li>
                <IconClock size={17} /> Clear verification status
              </li>
            </ul>
          </div>

          <div className="hero-visual" aria-label="Submission example">
            <div className="hero-blob hero-blob-blue" />
            <div className="hero-blob hero-blob-yellow" />
            <div className="receipt-card">
              <div className="receipt-head">
                <span className="receipt-mark">
                  <IconQr size={20} />
                </span>
                <span className="receipt-tag">Payment proof</span>
                <span className="pill pill-warning">Verification pending</span>
              </div>
              <div className="receipt-amount">
                <small>Amount</small>
                <strong>₹{appConfig.amount}</strong>
                <span>UPI</span>
              </div>
              <div className="receipt-rows">
                <div>
                  <span>Method</span>
                  <b>UPI QR code</b>
                </div>
                <div>
                  <span>Reference</span>
                  <b>UTR submitted</b>
                </div>
              </div>
              <div className="receipt-divider" />
              <div className="receipt-file">
                <span className="file-icon">
                  <IconFile size={18} />
                </span>
                <span>
                  <b>Aadhaar-front.pdf</b>
                  <small>1.2 MB · uploaded</small>
                </span>
                <span className="tick">
                  <IconCheck size={14} />
                </span>
              </div>
              <div className="receipt-file">
                <span className="file-icon yellow">
                  <IconFile size={18} />
                </span>
                <span>
                  <b>Marksheet.jpg</b>
                  <small>840 KB · uploaded</small>
                </span>
                <span className="tick">
                  <IconCheck size={14} />
                </span>
              </div>
              <div className="receipt-id">
                <span>SUBMISSION ID</span>
                <code>APV-260101-X7K2P9</code>
              </div>
              <span className="receipt-sticker">
                <IconShield size={15} /> Stored privately
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">Three simple steps</span>
            <h2>From payment to upload in minutes</h2>
            <p>
              Everything happens in one short flow. No passwords, no confusing
              menus, no account to manage.
            </p>
          </div>
          <div className="steps-grid">
            <article className="step-card">
              <span className="step-number">01</span>
              <span className="step-icon">
                <IconQr size={24} />
              </span>
              <h3>Scan &amp; pay ₹{appConfig.amount}</h3>
              <p>
                Scan the same UPI QR code shown to every customer. Pay the exact
                amount with any UPI app.
              </p>
            </article>
            <article className="step-card step-card-yellow">
              <span className="step-number">02</span>
              <span className="step-icon">
                <IconUpload size={24} />
              </span>
              <h3>Submit payment proof</h3>
              <p>
                Enter the UTR / transaction ID and upload a screenshot. Your proof
                is marked unverified until our team checks it.
              </p>
            </article>
            <article className="step-card">
              <span className="step-number">03</span>
              <span className="step-icon">
                <IconFile size={24} />
              </span>
              <h3>Upload documents</h3>
              <p>
                Add your PDF, JPG, PNG, DOC or DOCX files, watch the upload
                progress, and save your Submission ID.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section className="section section-tight">
        <div className="container">
          <div className="verification-panel">
            <div className="verification-copy">
              <span className="eyebrow">Honest by design</span>
              <h2>We never pretend a UTR verifies a payment.</h2>
              <p>
                There is no automatic payment gateway on this website. Entering a
                UTR or uploading a screenshot does <strong>not</strong> unlock
                anything automatically. Every payment is marked{' '}
                <strong>verification pending</strong> and checked manually against
                the bank statement.
              </p>
              <p className="fine-print">
                Need instant automatic unlocking? That requires a payment gateway
                with webhook-based verification — not a QR code and a manual UTR
                entry.
              </p>
            </div>
            <div className="verification-points">
              <div>
                <IconCheck size={18} />
                <span>UTR and screenshot stored as proof</span>
              </div>
              <div>
                <IconCheck size={18} />
                <span>Status shown honestly at every step</span>
              </div>
              <div>
                <IconCheck size={18} />
                <span>Manual review before processing</span>
              </div>
              <div>
                <IconCheck size={18} />
                <span>No fake “payment successful” messages</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container upload-info-grid">
          <div>
            <span className="eyebrow">Documents</span>
            <h2>What you can upload</h2>
            <p>
              Add multiple documents in one go. You can also come back in the same
              session to add more before your submission is processed.
            </p>
            <div className="type-chips">
              {['PDF', 'JPG', 'PNG', 'DOC', 'DOCX'].map((type) => (
                <span key={type} className="type-chip">
                  {type}
                </span>
              ))}
            </div>
            <ul className="check-list">
              <li>
                <IconCheck size={16} /> Max 10 MB per document
              </li>
              <li>
                <IconCheck size={16} /> Up to 20 documents per submission
              </li>
              <li>
                <IconCheck size={16} /> Private storage, never a public link
              </li>
            </ul>
          </div>
          <div className="security-card">
            <span className="security-icon">
              <IconShield size={30} />
            </span>
            <h3>Built with privacy in mind</h3>
            <p>
              Files are validated on the server, stored with randomised names, and
              kept out of the public web root. Only the verification team can
              retrieve them.
            </p>
            <span className="security-note">
              <IconLock size={15} /> Secure upload · No public access
            </span>
          </div>
        </div>
      </section>

      <section className="section" id="faqs">
        <div className="container faq-wrap">
          <div className="section-heading">
            <span className="eyebrow">Questions</span>
            <h2>Good to know</h2>
          </div>
          <div className="faq-list">
            {FAQS.map((faq) => (
              <details key={faq.q} className="faq-item">
                <summary>
                  <span>{faq.q}</span>
                  <IconChevronDown size={19} />
                </summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-band-inner">
          <div>
            <h2>Ready to send your documents?</h2>
            <p>
              Pay ₹{appConfig.amount} by UPI, submit your proof, and upload your
              files in one flow.
            </p>
          </div>
          <Link to="/payment" className="btn btn-dark btn-lg">
            Pay ₹{appConfig.amount} now
            <span className="btn-arrow">→</span>
          </Link>
        </div>
      </section>
    </>
  );
}
