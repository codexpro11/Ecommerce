import Icon from './Icon';
import './QuantityStepper.css';

export default function QuantityStepper({ value, onChange, min = 1, max = Infinity, label }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="One less">
        <Icon name="minus" size={16} />
      </button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="One more">
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}
