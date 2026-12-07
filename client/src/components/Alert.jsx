import { IconAlert, IconCheck, IconClock, IconInfo } from './Icons';

const ICONS = {
  info: IconInfo,
  warning: IconAlert,
  success: IconCheck,
  pending: IconClock,
};

export default function Alert({ tone = 'info', title, children, className = '' }) {
  const Icon = ICONS[tone] || IconInfo;
  return (
    <div className={`alert alert-${tone} ${className}`} role={tone === 'warning' ? 'note' : undefined}>
      <span className="alert-icon">
        <Icon size={20} />
      </span>
      <div className="alert-body">
        {title ? <strong>{title}</strong> : null}
        {children ? <div>{children}</div> : null}
      </div>
    </div>
  );
}
