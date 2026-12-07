import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { api, getApiError, uploadProgressHandler } from '../api';
import Alert from '../components/Alert';
import FileDropzone from '../components/FileDropzone';
import {
  IconAlert,
  IconArrowRight,
  IconCheck,
  IconFile,
  IconLock,
  IconShield,
  IconSpinner,
  IconTrash,
  IconUpload,
} from '../components/Icons';
import StatusPill from '../components/StatusPill';
import Stepper from '../components/Stepper';
import { appConfig } from '../config';
import {
  extensionOf,
  formatBytes,
  readSubmission,
  updateSubmission,
} from '../storage';

function makeKey(file) {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

export default function Upload() {
  const navigate = useNavigate();
  const [submission, setSubmission] = useState(() => readSubmission());
  const [files, setFiles] = useState([]);
  const [fileErrors, setFileErrors] = useState([]);
  const [error, setError] = useState('');
  const [fields, setFields] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    document.title = `Upload documents | ${appConfig.name}`;
  }, []);

  if (!submission) {
    return (
      <Navigate
        to="/payment"
        replace
        state={{ notice: 'Please submit your payment proof first, then upload documents.' }}
      />
    );
  }

  const existingDocuments = submission.documents || [];
  const remainingTotal = Math.max(
    0,
    appConfig.maxDocumentsTotal - existingDocuments.length,
  );
  const remainingThisUpload = Math.min(
    appConfig.maxDocumentsPerUpload,
    remainingTotal,
  );
  const newBytes = files.reduce((sum, item) => sum + item.file.size, 0);
  const canSubmit = files.length > 0 || existingDocuments.length > 0;

  function addFiles(incoming) {
    const errors = [];
    const accepted = [];
    const existingKeys = new Set(files.map((item) => item.key));

    for (const file of incoming) {
      if (files.length + accepted.length >= remainingThisUpload) {
        errors.push(`You can add up to ${remainingThisUpload} more file(s) in this upload.`);
        break;
      }
      const extension = extensionOf(file.name);
      if (!appConfig.allowedDocumentExtensions.includes(extension)) {
        errors.push(`${file.name}: only PDF, JPG, PNG, DOC and DOCX are allowed.`);
        continue;
      }
      if (file.size > appConfig.maxDocumentMb * 1024 * 1024) {
        errors.push(
          `${file.name}: ${formatBytes(file.size)} is larger than ${
            appConfig.maxDocumentMb
          } MB.`,
        );
        continue;
      }
      if (file.size === 0) {
        errors.push(`${file.name}: the file is empty.`);
        continue;
      }
      const key = makeKey(file);
      if (existingKeys.has(key)) {
        errors.push(`${file.name}: already selected.`);
        continue;
      }
      existingKeys.add(key);
      accepted.push({ id: key, key, file });
    }

    if (accepted.length > 0) {
      setFiles((current) => [...current, ...accepted]);
      setError('');
      setFields({});
    }
    setFileErrors(errors);
  }

  function removeFile(id) {
    setFiles((current) => current.filter((item) => item.id !== id));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setFields({});

    if (files.length === 0) {
      if (existingDocuments.length > 0) {
        navigate('/success');
        return;
      }
      setError('Add at least one document before continuing.');
      return;
    }

    const data = new FormData();
    files.forEach((item) => data.append('documents', item.file));

    setSubmitting(true);
    setProgress(1);
    try {
      const response = await api.post(
        `/submissions/${encodeURIComponent(submission.submissionId)}/documents`,
        data,
        {
          headers: { 'X-Upload-Token': submission.uploadToken },
          onUploadProgress: uploadProgressHandler(setProgress),
        },
      );
      setProgress(100);
      const next = updateSubmission({
        documents: [...existingDocuments, ...(response.data.documents || [])],
        documentsStatus: response.data.documentsStatus,
        paymentStatus: response.data.paymentStatus,
      });
      if (next) setSubmission(next);
      navigate('/success', { replace: true });
    } catch (requestError) {
      const details = getApiError(requestError);
      setFields(details.fields || {});
      setError(details.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container page upload-page">
      <Stepper current={2} />
      <div className="page-heading">
        <span className="eyebrow">
          <IconUpload size={15} /> Step 2 of 3
        </span>
        <h1>Upload your documents</h1>
        <p>
          Add one or more files. You will see the upload progress, and your
          documents are stored privately — never on a public URL.
        </p>
      </div>

      <div className="upload-layout">
        <section className="card upload-main" aria-labelledby="documents-title">
          <div className="card-head">
            <span className="card-icon">
              <IconUpload size={22} />
            </span>
            <div>
              <h2 id="documents-title">Choose documents</h2>
              <p>
                {existingDocuments.length > 0
                  ? `${existingDocuments.length} already uploaded`
                  : 'PDF, JPG, PNG, DOC or DOCX'}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate>
          <Alert tone="warning" title="Payment verification is still pending">
            Your payment proof was submitted successfully, but it has not been
            verified yet. You can upload documents now; our team will review your
            payment before processing.
          </Alert>

          {submission.paymentStatus === 'rejected' ? (
            <Alert tone="danger" title="This submission was rejected">
              Please contact support with your Submission ID before uploading more
              documents.
            </Alert>
          ) : null}

          {existingDocuments.length > 0 ? (
            <div className="existing-docs">
              <h3>Already uploaded</h3>
              {existingDocuments.map((doc, index) => (
                <div
                  className="file-item file-item-existing"
                  key={`${doc.originalName}-${index}`}
                >
                  <span className="file-type-icon pdf">
                    <IconFile size={18} />
                  </span>
                  <span className="file-item-info">
                    <strong>{doc.originalName}</strong>
                    <small>
                      {formatBytes(doc.sizeBytes)} · received
                    </small>
                  </span>
                  <span className="file-received">
                    <IconCheck size={15} /> Uploaded
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {remainingThisUpload > 0 ? (
            <FileDropzone
              accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
              multiple
              onFiles={addFiles}
              disabled={submitting}
              title="Click to upload or drag & drop"
              hint={`PDF, JPG, PNG, DOC, DOCX · Max ${appConfig.maxDocumentMb} MB each · Up to ${remainingThisUpload} files`}
            />
          ) : (
            <Alert tone="info" title="Document limit reached">
              You have added the maximum number of documents for this submission.
            </Alert>
          )}

          {fileErrors.length > 0 ? (
            <div className="file-errors" role="alert">
              {fileErrors.map((message) => (
                <p key={message}>
                  <IconAlert size={14} /> {message}
                </p>
              ))}
            </div>
          ) : null}

          {files.length > 0 ? (
            <div className="selected-files">
              <div className="selected-files-head">
                <h3>Ready to upload</h3>
                <span>
                  {files.length} file{files.length === 1 ? '' : 's'} ·{' '}
                  {formatBytes(newBytes)}
                </span>
              </div>
              {files.map((item) => (
                <div className="file-item" key={item.id}>
                  <span className="file-type-icon">
                    <IconFile size={18} />
                  </span>
                  <span className="file-item-info">
                    <strong>{item.file.name}</strong>
                    <small>{formatBytes(item.file.size)}</small>
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => removeFile(item.id)}
                    disabled={submitting}
                    aria-label={`Remove ${item.file.name}`}
                  >
                    <IconTrash size={17} />
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {error ? (
            <div className="form-error" role="alert">
              <IconAlert size={18} />
              <span>{error}</span>
            </div>
          ) : null}

          {fields.documents ? (
            <p className="field-error">{fields.documents}</p>
          ) : null}

          {submitting ? (
            <div className="upload-progress" aria-live="polite">
              <div className="upload-progress-head">
                <span>Uploading {files.length} file(s)…</span>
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
            disabled={
              submitting ||
              (!canSubmit && files.length === 0) ||
              submission.paymentStatus === 'rejected'
            }
          >
            {submitting ? (
              <>
                <IconSpinner size={18} /> Uploading…
              </>
            ) : files.length > 0 ? (
              <>
                Upload {files.length} document{files.length === 1 ? '' : 's'}{' '}
                <IconArrowRight size={18} />
              </>
            ) : (
              <>
                Continue to confirmation <IconArrowRight size={18} />
              </>
            )}
          </button>
          <p className="form-footnote">
            <IconLock size={14} /> Uploads are validated on the server and stored
            in private storage.
          </p>
          </form>
        </section>

        <aside className="upload-side">
          <section className="card summary-card" aria-labelledby="summary-title">
            <h2 id="summary-title">Your submission</h2>
            <div className="summary-id">
              <span>Submission ID</span>
              <code>{submission.submissionId}</code>
            </div>
            <dl className="summary-list">
              <div>
                <dt>Name</dt>
                <dd>{submission.fullName}</dd>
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
                <dt>Amount</dt>
                <dd>₹{appConfig.amount}</dd>
              </div>
              <div>
                <dt>Payment</dt>
                <dd>
                  <StatusPill status={submission.paymentStatus} />
                </dd>
              </div>
              <div>
                <dt>Documents</dt>
                <dd>
                  <StatusPill
                    status={submission.documentsStatus}
                    type="documents"
                  />
                </dd>
              </div>
            </dl>
            <div className="summary-note">
              <IconShield size={17} />
              <span>
                Keep this Submission ID safe. Support may ask for it if you need
                help.
              </span>
            </div>
          </section>

          <section className="card tip-card">
            <h3>Before you upload</h3>
            <ul className="check-list small">
              <li>
                <IconCheck size={15} /> Files are clear and readable.
              </li>
              <li>
                <IconCheck size={15} /> Use PDF for multi-page documents.
              </li>
              <li>
                <IconCheck size={15} /> Up to {appConfig.maxDocumentsTotal}{' '}
                documents in total.
              </li>
            </ul>
            <a
              href={`mailto:${appConfig.supportEmail}?subject=${encodeURIComponent(
                `Help with submission ${submission.submissionId}`,
              )}`}
              className="text-link"
            >
              Need to change something? Contact support
            </a>
          </section>
        </aside>
      </div>

      <p className="page-back">
        Need to start again? <Link to="/">Return to home</Link>
      </p>
    </div>
  );
}
