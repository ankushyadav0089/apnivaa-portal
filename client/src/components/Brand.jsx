import { Link } from 'react-router-dom';
import { appConfig } from '../config';

export default function Brand({ to = '/' }) {
  return (
    <Link to={to} className="brand">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="28" height="28">
          <path
            d="M13 35V13h8.1c6 0 9.5 2.8 9.5 7.7 0 4.9-3.6 7.9-9.6 7.9h-2.3V35H13Zm5.7-10.6h2c2.5 0 3.8-.9 3.8-2.7 0-1.7-1.3-2.6-3.7-2.6h-2.1v5.3Z"
            fill="currentColor"
          />
          <circle cx="34" cy="32" r="4" fill="var(--yellow-400)" />
        </svg>
      </span>
      <span className="brand-text">
        <strong>{appConfig.name}</strong>
        <small>{appConfig.serviceName}</small>
      </span>
    </Link>
  );
}
