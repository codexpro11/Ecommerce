import { statusOf } from '../../lib/orders';
import './OrderStatus.css';

export default function OrderStatus({ status }) {
  const { label, tone } = statusOf(status);
  return <span className={`order-status is-${tone}`}>{label}</span>;
}
