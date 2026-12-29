import './StateMessage.css';

/** An empty or error state: what happened and what to do next. */
export default function StateMessage({ title, children, action, as = 'h2', isError = false }) {
  const Heading = as;
  return (
    <div className="state-message" role={isError ? 'alert' : undefined}>
      <svg viewBox="0 0 16 18" aria-hidden="true">
        <path d="M0 18V8a8 8 0 0 1 16 0v10h-5V8a3 3 0 0 0-6 0v10z" />
      </svg>
      <Heading>{title}</Heading>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
