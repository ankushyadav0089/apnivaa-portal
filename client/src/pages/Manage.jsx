import { useEffect, useState } from 'react';
import { api, getApiError } from '../api';
import Alert from '../components/Alert';
import {
  IconArrowRight,
  IconCheck,
  IconCopy,
  IconFile,
  IconLock,
  IconShield,
} from '../components/Icons';
import StatusPill from '../components/StatusPill';
import { appConfig } from '../config';
import { formatBytes, formatDate } from '../storage';

const KEY_STORAGE = 'apnivaa:operator-key';

function downloadUrl(path) {
  const base = appConfig.apiBaseUrl.replace(/\/$/, '');
  if (/^https?:\/\//i.test(base)) {
    return `${base.replace(/\/api$/, '')}${path}`;
  }
  return path;
}

function ManageRow({ item, operatorKey, onStatusChange }) {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [note, setNote] = useState('');

  async function openDetail() {
    setOpen((current) => !current);
    if (detail) return;
    try {
      const response = await api.get(
        `/manage/submissions/${encodeURIComponent(item.submissionId)}`,
        { headers: { 'X-Operator-Key': operatorKey } },
      );
      setDetail(response.data);
      setNote(response.data.verificationNote || '');
    } catch (requestError) {
      setError(getApiError(requestError).message);
    }
  }

  async function updateStatus(paymentStatus) {
    setBusy(true);
    setError('');
    try {
      const response = await api.patch(
        `/manage/submissions/${encodeURIComponent(item.submissionId)}`,
        { paymentStatus, note },
        { headers: { 'X-Operator-Key': operatorKey } },
      );
      onStatusChange(item.submissionId, response.data);
      setDetail((current) =>
        current ? { ...current, ...response.data } : current,
      );
    } catch (requestError) {
      setError(getApiError(requestError).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyLink(url) {
    try {
      await navigator.clipboard.writeText(downloadUrl(url));
      setCopied(url);
      window.setTimeout(() => setCopied(''), 2000);
    } catch {
      setCopied('');
    }
  }

  const files = detail?.documents || [];
  const proof = detail?.proof;

  return (
    <div className="manage-item">
      <button
        type="button"
        className="manage-item-head"
        onClick={openDetail}
        aria-expanded={open}
      >
        <span className="manage-id">{item.submissionId}</span>
        <span className="manage-name">
          {item.fullName}
          <small>
            {item.mobile} · {formatDate(item.createdAt)}
          </small>
        </span>
        <span className="manage-pills">
          <StatusPill status={item.paymentStatus} />
          <StatusPill status={item.documentsStatus} type="documents" />
        </span>
        <span className="manage-count">
          {item.documentCount} file{item.documentCount === 1 ? '' : 's'}
        </span>
      </button>

      {open ? (
        <div className="manage-item-body">
          {error ? <p className="field-error">{error}</p> : null}
          {!detail ? (
            <p className="manage-loading">Loading private files…</p>
          ) : (
            <>
              <dl className="summary-list compact manage-summary">
                <div>
                  <dt>UTR</dt>
                  <dd>{detail.utr}</dd>
                </div>
                <div>
                  <dt>Amount</dt>
                  <dd>₹{detail.amount}</dd>
                </div>
                {detail.email ? (
                  <div>
                    <dt>Email</dt>
                    <dd>{detail.email}</dd>
                  </div>
                ) : null}
                <div>
                  <dt>Status</dt>
                  <dd>{detail.paymentStatus}</dd>
                </div>
              </dl>

              <div className="manage-files">
                <h3>Payment screenshot</h3>
                {proof ? (
                  <div className="manage-file">
                    <IconFile size={18} />
                    <span>
                      {proof.name} <small>{formatBytes(proof.sizeBytes)}</small>
                    </span>
                    <a
                      className="btn btn-ghost btn-sm"
                      href={downloadUrl(proof.url)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open link <IconArrowRight size={14} />
                    </a>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => copyLink(proof.url)}
                    >
                      {copied === proof.url ? (
                        <>
                          <IconCheck size={14} /> Copied
                        </>
                      ) : (
                        <>
                          <IconCopy size={14} /> Copy link
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <p className="manage-loading">No screenshot.</p>
                )}

                <h3>Documents</h3>
                {files.length === 0 ? (
                  <p className="manage-loading">No documents uploaded yet.</p>
                ) : (
                  files.map((file) => (
                    <div className="manage-file" key={file.id}>
                      <IconFile size={18} />
                      <span>
                        {file.originalName}{' '}
                        <small>{formatBytes(file.sizeBytes)}</small>
                      </span>
                      <a
                        className="btn btn-ghost btn-sm"
                        href={downloadUrl(file.url)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open link <IconArrowRight size={14} />
                      </a>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => copyLink(file.url)}
                      >
                        {copied === file.url ? (
                          <>
                            <IconCheck size={14} /> Copied
                          </>
                        ) : (
                          <>
                            <IconCopy size={14} /> Copy link
                          </>
                        )}
                      </button>
                    </div>
                  ))
                )}
                <p className="field-hint">
                  Links are private, expire in{' '}
                  {Math.round(appConfig.documentLinkMinutes)} minutes, and can be
                  re-generated from this page. Never post them publicly.
                </p>
              </div>

              <div className="manage-actions">
                <label className="manage-note">
                  <span>Verification note (optional)</span>
                  <input
                    type="text"
                    value={note}
                    maxLength={500}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Matched bank statement on 07 Dec"
                  />
                </label>
                <div className="manage-buttons">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={busy || detail.paymentStatus === 'verified'}
                    onClick={() => updateStatus('verified')}
                  >
                    <IconCheck size={15} /> Mark verified
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy || detail.paymentStatus === 'rejected'}
                    onClick={() => updateStatus('rejected')}
                  >
                    Mark rejected
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default function Manage() {
  const [operatorKey, setOperatorKey] = useState(
    () => sessionStorage.getItem(KEY_STORAGE) || '',
  );
  const [inputKey, setInputKey] = useState('');
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [authed, setAuthed] = useState(false);

  useEffect(() => {
    document.title = `Document access | ${appConfig.name}`;
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.setAttribute('name', 'robots');
      document.head.appendChild(robots);
    }
    robots.setAttribute('content', 'noindex, nofollow');
    return undefined;
  }, []);

  useEffect(() => {
    if (operatorKey) loadSubmissions(operatorKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadSubmissions(key) {
    setLoading(true);
    setError('');
    try {
      const response = await api.get('/manage/submissions?limit=50', {
        headers: { 'X-Operator-Key': key },
      });
      setItems(response.data.submissions);
      setTotal(response.data.total);
      setAuthed(true);
      sessionStorage.setItem(KEY_STORAGE, key);
    } catch (requestError) {
      const info = getApiError(requestError);
      setAuthed(false);
      if (info.status === 401) {
        sessionStorage.removeItem(KEY_STORAGE);
        setOperatorKey('');
        setError('Wrong access key. Try again.');
      } else {
        setError(info.message);
      }
    } finally {
      setLoading(false);
    }
  }

  function submitKey(event) {
    event.preventDefault();
    if (!inputKey.trim()) return;
    setOperatorKey(inputKey.trim());
    loadSubmissions(inputKey.trim());
    setInputKey('');
  }

  function handleStatusChange(submissionId, patch) {
    setItems((current) =>
      current.map((item) =>
        item.submissionId === submissionId ? { ...item, ...patch } : item,
      ),
    );
  }

  return (
    <div className="container page manage-page">
      <span className="eyebrow">
        <IconLock size={14} /> Private access
      </span>
      <h1>Uploaded documents</h1>
      <p className="manage-intro">
        This page is for the Apnivaa team only. Enter the operator access key to
        view payment screenshots and documents through short-lived private links.
        There is no public file URL.
      </p>

      {!authed ? (
        <form className="card manage-login" onSubmit={submitKey}>
          <h2>Operator access key</h2>
          <p>
            The key is set as <code>OPERATOR_KEY</code> on the server. It is never
            stored in the browser history or in a URL.
          </p>
          <div className="field">
            <label htmlFor="operator-key">Access key</label>
            <input
              id="operator-key"
              type="password"
              autoComplete="off"
              value={inputKey}
              onChange={(event) => setInputKey(event.target.value)}
              placeholder="Paste the operator key"
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Checking…' : 'Open document console'}
          </button>
          {error ? <p className="field-error">{error}</p> : null}
          <p className="field-hint">
            Need help? Ask the site owner for the key. It is not the same as a
            customer Submission ID.
          </p>
        </form>
      ) : (
        <>
          <div className="manage-toolbar">
            <p>
              <strong>{total}</strong> submission{total === 1 ? '' : 's'} · showing
              the latest {items.length}
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => loadSubmissions(operatorKey)}
              disabled={loading}
            >
              Refresh
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                sessionStorage.removeItem(KEY_STORAGE);
                setOperatorKey('');
                setAuthed(false);
                setItems([]);
              }}
            >
              Lock
            </button>
          </div>

          {error ? <Alert tone="danger" title="Could not load">{error}</Alert> : null}

          {items.length === 0 && !loading ? (
            <Alert tone="info" title="No submissions yet">
              New payment proofs will appear here automatically.
            </Alert>
          ) : null}

          <div className="manage-list">
            {items.map((item) => (
              <ManageRow
                key={item.submissionId}
                item={item}
                operatorKey={operatorKey}
                onStatusChange={handleStatusChange}
              />
            ))}
          </div>

          <div className="manage-footnote">
            <IconShield size={17} />
            <span>
              Every file is stored privately. Access requires this key and a signed
              link that expires automatically.
            </span>
          </div>
        </>
      )}
    </div>
  );
}
