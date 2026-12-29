import { useState } from 'react';
import { subscribeToNewsletter } from '../../api/client';
import './Newsletter.css';

export default function Newsletter() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setStatus('sending');
    setError(null);
    try {
      await subscribeToNewsletter(email.trim());
      setStatus('done');
    } catch (e) {
      setError(e.message);
      setStatus('idle');
    }
  };

  return (
    <section className="newsletter" aria-labelledby="newsletter">
      <div className="container newsletter-inner">
        <h2 id="newsletter">First look at what is new.</h2>
        {status === 'done' ? (
          <p className="newsletter-done" role="status">
            You are on the list.
          </p>
        ) : (
          <form onSubmit={submit}>
            <label htmlFor="newsletter-email">Your email</label>
            <div className="newsletter-row">
              <input
                id="newsletter-email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-describedby="newsletter-hint"
              />
              <button type="submit" className="btn btn-primary" disabled={status === 'sending'}>
                {status === 'sending' ? 'Signing up…' : 'Sign up'}
              </button>
            </div>
            <p id="newsletter-hint" role={error ? 'alert' : undefined}>
              {error ?? 'We will only write about new products.'}
            </p>
          </form>
        )}
      </div>
    </section>
  );
}
