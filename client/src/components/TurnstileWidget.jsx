import { useEffect, useRef, useState } from 'react';

let scriptPromise = null;

function loadTurnstileScript() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-apv-turnstile]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile));
      existing.addEventListener('error', reject);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.apvTurnstile = 'true';
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => reject(new Error('Could not load Turnstile'));
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export default function TurnstileWidget({ siteKey, onToken, resetSignal = 0 }) {
  const containerRef = useRef(null);
  const widgetRef = useRef(null);
  const callbackRef = useRef(onToken);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    callbackRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!siteKey) return undefined;
    let cancelled = false;

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        widgetRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          size: 'normal',
          callback: (token) => callbackRef.current?.(token),
          'expired-callback': () => callbackRef.current?.(''),
          'error-callback': () => callbackRef.current?.(''),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
          callbackRef.current?.('');
        }
      });

    return () => {
      cancelled = true;
      if (widgetRef.current && window.turnstile) {
        window.turnstile.remove(widgetRef.current);
        widgetRef.current = null;
      }
    };
  }, [siteKey]);

  useEffect(() => {
    if (!resetSignal || !widgetRef.current || !window.turnstile) return;
    window.turnstile.reset(widgetRef.current);
    callbackRef.current?.('');
  }, [resetSignal]);

  if (!siteKey) return null;

  return (
    <div className="turnstile-wrap">
      {failed ? (
        <p className="field-hint error-text">
          Human verification could not load. Refresh the page and try again.
        </p>
      ) : (
        <div ref={containerRef} />
      )}
    </div>
  );
}
