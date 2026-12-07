import { IconCheck } from './Icons';

const STEPS = ['Pay ₹999', 'Upload documents', 'Complete'];

export default function Stepper({ current = 1 }) {
  return (
    <ol className="stepper" aria-label="Submission progress">
      {STEPS.map((label, index) => {
        const number = index + 1;
        const state = number < current ? 'done' : number === current ? 'active' : 'upcoming';
        return (
          <li
            key={label}
            className={`stepper-item ${state}`}
            aria-current={number === current ? 'step' : undefined}
          >
            <span className="stepper-dot">
              {state === 'done' ? <IconCheck size={15} /> : number}
            </span>
            <span className="stepper-label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
