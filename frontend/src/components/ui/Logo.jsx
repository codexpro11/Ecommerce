import { BRAND } from '../../config/brand';
import './Logo.css';

export default function Logo() {
  return (
    <span className="logo">
      <svg viewBox="0 0 16 18" aria-hidden="true">
        <path d="M0 18V8a8 8 0 0 1 16 0v10h-5V8a3 3 0 0 0-6 0v10z" />
      </svg>
      {BRAND.name}
    </span>
  );
}
