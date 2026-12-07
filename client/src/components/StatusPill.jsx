export default function StatusPill({ status, type = 'payment' }) {
  let tone = 'warning';
  let label = 'Verification pending';

  if (type === 'documents') {
    if (status === 'received') {
      tone = 'success';
      label = 'Documents received';
    } else {
      tone = 'pending';
      label = 'Documents pending';
    }
  } else if (status === 'verified') {
    tone = 'success';
    label = 'Payment verified';
  } else if (status === 'rejected') {
    tone = 'danger';
    label = 'Payment rejected';
  }

  return <span className={`pill pill-${tone}`}>{label}</span>;
}
