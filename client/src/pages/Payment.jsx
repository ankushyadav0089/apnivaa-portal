import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, getApiError, uploadProgressHandler } from '../api';
import Alert from '../components/Alert';
import FileDropzone from '../components/FileDropzone';
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconImage,
  IconLock,
  IconQr,
  IconShield,
  IconSpinner,
  IconTrash,
} from '../components/Icons';
import Stepper from '../components/Stepper';
import TurnstileWidget from '../components/TurnstileWidget';
import { appConfig } from '../config';
import { formatBytes, extensionOf, saveSubmission } from '../storage';

const ALLOWED_SCREENSHOT_TYPES = ['jpg', 'jpeg', 'png', 'webp'];

function validate(values, screenshot) {
  const errors = {};
  if (values.fullName.trim().length < 2) {
    errors.fullName = 'Enter your full name.';
  }
  let mobile = values.mobile.replace(/\D/g, '');
  if (mobile.length === 12 && mobile.startsWith('91')) mobile = mobile.slice(2);
  if (mobile.length === 11 && mobile.startsWith('0')) mobile = mobile.slice(1);
  if (!/^[6-9]\d{9}$/.test(mobile)) {
    errors.mobile = 'Enter a valid 10-digit Indian mobile number.';
  }
  if (
    values.email.trim() &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())
  ) {
    errors.email = 'Enter a valid email address or leave it blank.';
  }
  const utr = values.utr.replace(/[^A-Za-z0-9]/g, '');
  if (utr.length < 8 || utr.length > 30) {
    errors.utr = 'Enter the 8–30 character UTR / transaction ID.';
  }
  if (!screenshot) {
    errors.screenshot = 'Upload a screenshot of your payment.';
  }
  if (!values.paidConfirmed) {
    errors.paidConfirmed = 'Please confirm that you have paid ₹999.';
  }
  return errors;
}

export default function Payment() {
  const navigate = useNavigate();
  const location = useLocation();
  const formStartedAt = useRef(Date.now());
  const errorBoxRef = useRef(null);
  const [values, setValues] = useState({
    fullName: '',
    mobile: '',
    email: '',
    utr: '',
    paidConfirmed: false,
  });
  const [screenshot, setScreenshot] = useState(null);
  const [preview, setPreview] = useState('');
  const [fields, setFields] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [qrFailed, setQrFailed] = useState(false);
  const notice = location.state?.notice;

  useEffect(() => {
    document.title = `Pay ₹${appConfig.amount} | ${appConfig.name}`;
  }, []);

  useEffect(() => {
    if (!screenshot) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(screenshot);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [screenshot]);

  useEffect(() => {
    if (error && errorBoxRef.current) {
      errorBoxRef.current.focus({ preventScroll: true });
      errorBoxRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [error]);

  function setField(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    setFields((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function handleScreenshot(files) {
    const file = files[0];
    if (!file) return;
    const extension = extensionOf(file.name);
    if (!ALLOWED_SCREENSHOT_TYPES.includes(extension)) {
      setFields((current) => ({
        ...current,
        screenshot: 'Use a JPG, PNG or WEBP screenshot.',
      }));
      return;
    }
    if (file.size > appConfig.maxScreenshotMb * 1024 * 1024) {
      setFields((current) => ({
        ...current,
        screenshot: `Screenshot must be ${appConfig.maxScreenshotMb} MB or smaller.`,
      }));
      return;
    }
    setScreenshot(file);
    setFields((current) => {
      const next = { ...current };
      delete next.screenshot;
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const nextFields = validate(values, screenshot);
    if (appConfig.turnstileSiteKey && !turnstileToken) {
      nextFields.turnstile = 'Complete the human verification check.';
    }
    if (Object.keys(nextFields).length > 0) {
      setFields(nextFields);
      setError('Please check the highlighted fields and try again.');
      return;
    }

    const data = new FormData();
    data.append('fullName', values.fullName.trim());
    data.append('mobile', values.mobile.trim());
    data.append('email', values.email.trim());
    data.append('utr', values.utr.trim());
    data.append('paidConfirmed', 'true');
    data.append('formStartedAt', String(formStartedAt.current));
    data.append('website', '');
    if (turnstileToken) data.append('cf-turnstile-response', turnstileToken);
    data.append('screenshot', screenshot);

    setSubmitting(true);
    setProgress(1);
    try {
      const response = await api.post('/submissions/payment', data, {
        onUploadProgress: uploadProgressHandler(setProgress),
      });
      setProgress(100);
      saveSubmission({ ...response.data, documents: [] });
      navigate('/upload', { replace: true });
    } catch (requestError) {
      const details = getApiError(requestError);
      setFields(details.fields || {});
      setError(details.message);
      if (appConfig.turnstileSiteKey) {
        setTurnstileToken('');
        setTurnstileReset((current) => current + 1);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const upiLink =
    appConfig.upiId && !appConfig.qrIsPlaceholder
      ? `upi://pay?pa=${encodeURIComponent(appConfig.upiId)}&pn=${encodeURIComponent(
          `${appConfig.name} ${appConfig.serviceName}`,
        )}&am=${appConfig.amount}&cu=INR&tn=${encodeURIComponent('Document service')}`
      : '';

  return (
    <div className="container page payment-page">
      <Stepper current={1} />
      <div className="page-heading">
        <span className="eyebrow">
          <IconQr size={15} /> Step 1 of 3
        </span>
        <h1>Pay ₹{appConfig.amount} &amp; submit proof</h1>
        <p>
          Scan the QR code with any UPI app. After paying, enter the UTR and upload
          your payment screenshot below. No account needed.
        </p>
      </div>

      {notice ? (
        <Alert tone="warning" title="Start with payment">
          {notice}
        </Alert>
      ) : null}

      <div className="payment-grid">
        <section className="card qr-card" aria-labelledby="qr-title">
          <div className="card-head">
            <span className="card-icon">
              <IconQr size={22} />
            </span>
            <div>
              <h2 id="qr-title">Scan &amp; pay</h2>
              <p>Use any UPI app</p>
            </div>
          </div>

          <div className="qr-frame">
            {qrFailed ? (
              <div className="qr-missing" role="img" aria-label="QR code unavailable">
                <IconAlert size={28} />
                <strong>QR image unavailable</strong>
                <span>Please contact support.</span>
              </div>
            ) : (
              <img
                src={appConfig.upiQrImage}
                alt={`UPI QR code to pay ₹${appConfig.amount}`}
                width="280"
                height="280"
                onError={() => setQrFailed(true)}
              />
            )}
            <span className="qr-corner qr-corner-tl" />
            <span className="qr-corner qr-corner-tr" />
            <span className="qr-corner qr-corner-bl" />
            <span className="qr-corner qr-corner-br" />
          </div>

          {appConfig.qrIsPlaceholder ? (
            <Alert tone="warning" title="Demo QR code">
              This is a placeholder image. Replace{' '}
              <code>public/upi-qr.png</code> with your UPI QR and set{' '}
              <code>VITE_QR_PLACEHOLDER=false</code> before accepting payments.
            </Alert>
          ) : null}

          <div className="amount-box">
            <div>
              <span>Amount to pay</span>
              <strong>₹{appConfig.amount}</strong>
            </div>
            <span className="amount-exact">Pay exact amount</span>
          </div>

          {appConfig.upiId ? (
            <div className="upi-row">
              <span>UPI ID</span>
              <code>{appConfig.upiId}</code>
            </div>
          ) : null}

          {upiLink ? (
            <a className="btn btn-yellow btn-block" href={upiLink}>
              Open UPI app
              <IconArrowRight size={17} />
            </a>
          ) : null}

          <ol className="pay-instructions">
            <li>
              <span>1</span>
              <p>Scan this QR code in GPay, PhonePe, Paytm or any UPI app.</p>
            </li>
            <li>
              <span>2</span>
              <p>
                Pay exactly <strong>₹{appConfig.amount}</strong> to the displayed
                UPI account.
              </p>
            </li>
            <li>
              <span>3</span>
              <p>Copy the UTR / transaction ID and take a screenshot.</p>
            </li>
          </ol>

          <div className="qr-secure">
            <IconShield size={17} />
            <span>
              Same QR for every customer · No login required to pay
            </span>
          </div>
        </section>

        <section className="card form-card" aria-labelledby="proof-title">
          <div className="card-head">
            <span className="card-icon yellow">
              <IconImage size={22} />
            </span>
            <div>
              <h2 id="proof-title">Submit payment proof</h2>
              <p>Takes about a minute</p>
            </div>
          </div>

          <Alert tone="warning" title="Payment is not verified automatically">
            Entering a UTR or uploading a screenshot does not verify your payment.
            Your submission will show <strong>verification pending</strong> until
            our team checks it manually.
          </Alert>

          {error ? (
            <div
              className="form-error"
              role="alert"
              tabIndex={-1}
              ref={errorBoxRef}
            >
              <IconAlert size={18} />
              <span>{error}</span>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} noValidate>
            <div className="field-grid">
              <div className="field field-full">
                <label htmlFor="fullName">Full name</label>
                <input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  maxLength={80}
                  placeholder="As per your documents"
                  value={values.fullName}
                  onChange={(event) => setField('fullName', event.target.value)}
                  aria-invalid={Boolean(fields.fullName)}
                  aria-describedby={fields.fullName ? 'fullName-error' : undefined}
                  disabled={submitting}
                  required
                />
                {fields.fullName ? (
                  <p className="field-error" id="fullName-error">
                    {fields.fullName}
                  </p>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="mobile">Mobile number</label>
                <input
                  id="mobile"
                  name="mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  maxLength={15}
                  placeholder="98765 43210"
                  value={values.mobile}
                  onChange={(event) => setField('mobile', event.target.value)}
                  aria-invalid={Boolean(fields.mobile)}
                  aria-describedby={fields.mobile ? 'mobile-error' : undefined}
                  disabled={submitting}
                  required
                />
                {fields.mobile ? (
                  <p className="field-error" id="mobile-error">
                    {fields.mobile}
                  </p>
                ) : null}
              </div>

              <div className="field">
                <label htmlFor="email">
                  Email <span className="optional">(optional)</span>
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  placeholder="you@example.com"
                  value={values.email}
                  onChange={(event) => setField('email', event.target.value)}
                  aria-invalid={Boolean(fields.email)}
                  aria-describedby={fields.email ? 'email-error' : undefined}
                  disabled={submitting}
                />
                {fields.email ? (
                  <p className="field-error" id="email-error">
                    {fields.email}
                  </p>
                ) : null}
              </div>

              <div className="field field-full">
                <label htmlFor="utr">UTR / Transaction ID</label>
                <input
                  id="utr"
                  name="utr"
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  spellCheck="false"
                  maxLength={30}
                  placeholder="e.g. 123456789012"
                  value={values.utr}
                  onChange={(event) =>
                    setField('utr', event.target.value.toUpperCase())
                  }
                  aria-invalid={Boolean(fields.utr)}
                  aria-describedby={fields.utr ? 'utr-error' : 'utr-hint'}
                  disabled={submitting}
                  required
                />
                {fields.utr ? (
                  <p className="field-error" id="utr-error">
                    {fields.utr}
                  </p>
                ) : (
                  <p className="field-hint" id="utr-hint">
                    Find this on the payment success screen in your UPI app.
                  </p>
                )}
              </div>
            </div>

            <div className="field">
              <label id="screenshot-label">Payment screenshot</label>
              {screenshot ? (
                <div className="file-preview">
                  <span className="file-preview-thumb">
                    {preview ? (
                      <img src={preview} alt="Selected payment screenshot" />
                    ) : (
                      <IconImage size={24} />
                    )}
                  </span>
                  <span className="file-preview-info">
                    <strong>{screenshot.name}</strong>
                    <small>{formatBytes(screenshot.size)} · ready to upload</small>
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setScreenshot(null)}
                    aria-label="Remove screenshot"
                    disabled={submitting}
                  >
                    <IconTrash size={18} />
                  </button>
                </div>
              ) : (
                <FileDropzone
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onFiles={handleScreenshot}
                  disabled={submitting}
                  title="Click to upload or drag & drop"
                  hint={`JPG, PNG or WEBP · Max ${appConfig.maxScreenshotMb} MB`}
                  compact
                />
              )}
              {fields.screenshot ? (
                <p className="field-error">{fields.screenshot}</p>
              ) : null}
            </div>

            <label className={`checkbox-field ${fields.paidConfirmed ? 'has-error' : ''}`}>
              <input
                type="checkbox"
                checked={values.paidConfirmed}
                onChange={(event) => setField('paidConfirmed', event.target.checked)}
                disabled={submitting}
              />
              <span className="checkbox-box">
                <IconCheck size={13} />
              </span>
              <span>
                I have paid <strong>₹{appConfig.amount}</strong> via UPI and the
                details above are correct.
              </span>
            </label>
            {fields.paidConfirmed ? (
              <p className="field-error">{fields.paidConfirmed}</p>
            ) : null}

            <TurnstileWidget
              siteKey={appConfig.turnstileSiteKey}
              onToken={setTurnstileToken}
              resetSignal={turnstileReset}
            />
            {fields.turnstile ? (
              <p className="field-error">{fields.turnstile}</p>
            ) : null}

            {submitting ? (
              <div className="upload-progress" aria-live="polite">
                <div className="upload-progress-head">
                  <span>Uploading payment proof…</span>
                  <strong>{Math.min(progress, 100)}%</strong>
                </div>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  aria-valuenow={Math.min(progress, 100)}
                >
                  <span style={{ width: `${Math.min(progress, 100)}%` }} />
                </div>
              </div>
            ) : null}

            <button
              type="submit"
              className="btn btn-primary btn-block btn-lg"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <IconSpinner size={18} /> Submitting…
                </>
              ) : (
                <>
                  Submit payment proof <IconArrowRight size={18} />
                </>
              )}
            </button>
            <p className="form-footnote">
              <IconLock size={14} /> Your screenshot is stored privately and is
              never shown on a public page.
            </p>
          </form>
        </section>
      </div>

      <p className="page-back">
        Not ready? <Link to="/">Return to home</Link>
      </p>
    </div>
  );
}
