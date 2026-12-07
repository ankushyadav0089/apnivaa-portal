import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../api';
import Alert from '../components/Alert';
import {
  IconArrowRight,
  IconCheck,
  IconClock,
  IconCopy,
  IconFile,
  IconLock,
  IconShield,
  IconUpload,
} from '../components/Icons';
import StatusPill from '../components/StatusPill';
import Stepper from '../components/Stepper';
import { appConfig } from '../config';
import {
  formatBytes,
  formatDate,
  readSubmission,
  saveSubmission,
} from '../storage';

export default function Success() {
  const [submission, setSubmission] = useState(() => readSubmission());
  const [copied, setCopied] = useState(false);
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    document.title = `Submission received | ${appConfig.name}`;
  }, []);

  useEffect(() => {
    if (!submission?.submissionId || !submission?.uploadToken) return undefined;
    let active = true;
    api
      .get(`/submissions/${encodeURIComponent(submission.submissionId)}`, {
        headers: { 'X-Upload-Token': submission.uploadToken },
      })
      .then((response) => {
        if (!active) return;
        setSubmission((current) => {
          if (!current) return current;
          const next = { ...current, ...response.data, uploadToken: current.uploadToken };
          saveSubmission(next);
          return next;
        });
      })
      .catch(() => {
        if (active) setStatusError('Could not refresh the latest status.');
      });
    return () => {
      active = false;
    };
  }, [submission?.submissionId, submission?.uploadToken]);

  if (!submission) {
    return <Navigate to="/" replace />;
  }

  const documents = submission.documents || [];
  const paymentVerified = submission.paymentStatus === 'verified';
  const paymentRejected = submission.paymentStatus === 'rejected';

  async function copyId() {
    try {
      await navigator.clipboard.writeText(submission.submissionId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const area = document.createElement('textarea');
      area.value = submission.submissionId;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  }

  return (
    <div className="container page success-page">
      <Stepper current={3} />

      <div className="success-hero">
        <span className="success-check" aria-hidden="true">
          <IconCheck size={38} />
        </span>
        <span className="eyebrow">
          <IconCheck size={14} /> Submission received
        </span>
        <h1>You&apos;re all set, {submission.fullName.split(' ')[0]}.</h1>
        <p>
          Your payment proof and documents have been received. Save your
          Submission ID below — you may need it for support.
        </p>

        <div className="submission-id-card">
          <div>
            <span>SUBMISSION ID</span>
            <code>{submission.submissionId}</code>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={copyId}>
            {copied ? (
              <>
                <IconCheck size={16} /> Copied
              </>
            ) : (
              <>
                <IconCopy size={16} /> Copy ID
              </>
            )}
          </button>
        </div>

        <div className="success-actions">
          <Link to="/" className="btn btn-primary">
            Back to home
          </Link>
          <Link to="/upload" className="btn btn-ghost">
            <IconUpload size={17} /> Add more documents
          </Link>
        </div>
      </div>

      {paymentVerified ? (
        <Alert tone="success" title="Payment verified">
          Our team has verified your payment. Your documents are being processed.
        </Alert>
      ) : paymentRejected ? (
        <Alert tone="danger" title="Payment could not be verified">
          Please contact support with your Submission ID and UTR. Do not make
          another payment without speaking to us first.
        </Alert>
      ) : (
        <Alert tone="warning" title="Payment verification is pending">
          This is not a payment confirmation. Your payment has{' '}
          <strong>not been verified automatically</strong>. Our team will check
          the UTR and screenshot against the bank statement before processing your
          documents.
        </Alert>
      )}

      {statusError ? <p className="field-hint">{statusError}</p> : null}

      <div className="success-grid">
        <section className="card status-card" aria-labelledby="status-title">
          <h2 id="status-title">Submission status</h2>
          <div className="status-row">
            <span className="status-row-icon warning">
              <IconClock size={19} />
            </span>
            <div>
              <span>Payment proof</span>
              <StatusPill status={submission.paymentStatus} />
            </div>
          </div>
          <div className="status-row">
            <span className="status-row-icon success">
              <IconFile size={19} />
            </span>
            <div>
              <span>Documents</span>
              <StatusPill status={submission.documentsStatus} type="documents" />
            </div>
          </div>
          <dl className="summary-list compact">
            <div>
              <dt>Amount</dt>
              <dd>₹{appConfig.amount}</dd>
            </div>
            <div>
              <dt>Mobile</dt>
              <dd>{submission.mobile}</dd>
            </div>
            {submission.email ? (
              <div>
                <dt>Email</dt>
                <dd>{submission.email}</dd>
              </div>
            ) : null}
            <div>
              <dt>Submitted</dt>
              <dd>{formatDate(submission.createdAt)}</dd>
            </div>
            {submission.verifiedAt ? (
              <div>
                <dt>Verified</dt>
                <dd>{formatDate(submission.verifiedAt)}</dd>
              </div>
            ) : null}
          </dl>
          <div className="summary-note">
            <IconLock size={17} />
            <span>
              Your details and documents are stored privately. No public links are
              created.
            </span>
          </div>
        </section>

        <section className="card next-card" aria-labelledby="next-title">
          <h2 id="next-title">What happens next</h2>
          <ol className="next-steps">
            <li>
              <span>1</span>
              <div>
                <strong>Payment review</strong>
                <p>
                  We check the UTR and screenshot against our bank statement.
                  This is a manual step.
                </p>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <strong>Document review</strong>
                <p>
                  Our team reviews your uploaded files and contacts you if
                  anything is missing or unclear.
                </p>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>We contact you</strong>
                <p>
                  You will be reached on your mobile number{submission.email ? ' or email' : ''}{' '}
                  if we need more information.
                </p>
              </div>
            </li>
          </ol>
          <div className="next-help">
            <IconShield size={18} />
            <span>
              Need help? Email{' '}
              <a href={`mailto:${appConfig.supportEmail}`}>
                {appConfig.supportEmail}
              </a>{' '}
              and include your Submission ID.
            </span>
          </div>
        </section>
      </div>

      <section className="card docs-card" aria-labelledby="docs-title">
        <div className="docs-card-head">
          <div>
            <h2 id="docs-title">Documents received</h2>
            <p>
              {documents.length} file{documents.length === 1 ? '' : 's'} uploaded
            </p>
          </div>
          <span className="pill pill-success">
            <IconCheck size={14} /> Private
          </span>
        </div>
        {documents.length > 0 ? (
          <div className="success-docs">
            {documents.map((doc, index) => (
              <div className="file-item file-item-existing" key={`${doc.originalName}-${index}`}>
                <span className="file-type-icon pdf">
                  <IconFile size={18} />
                </span>
                <span className="file-item-info">
                  <strong>{doc.originalName}</strong>
                  <small>{formatBytes(doc.sizeBytes)}</small>
                </span>
                <span className="file-received">
                  <IconCheck size={15} /> Uploaded
                </span>
              </div>
            ))}
          </div>
        ) : (
          <Alert tone="info" title="No documents uploaded yet">
            You can add documents now. <Link to="/upload">Go to upload</Link>.
          </Alert>
        )}
      </section>

      <div className="save-id-note">
        <IconShield size={18} />
        <p>
          <strong>Keep your Submission ID safe.</strong> This session is tied to
          this browser. If you close it, you can still contact support with your ID
          and mobile number.
        </p>
        <Link to="/" className="text-link">
          Done <IconArrowRight size={15} />
        </Link>
      </div>
    </div>
  );
}
