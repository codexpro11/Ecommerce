import { useState } from 'react';
import { Link } from 'react-router-dom';
import MyOrdersList from '../components/orders/MyOrdersList';
import { useWishlist } from '../context/contexts';
import { useMyOrders } from '../hooks/useMyOrders';
import { usePageMeta } from '../hooks/usePageMeta';
import { useProfile } from '../hooks/useProfile';
import { plural } from '../lib/format';
import './Account.css';

const RECENT = 3;

/** The server has no accounts yet, so the details here live in this browser. */
export default function Account() {
  usePageMeta({ title: 'Account', index: false });
  const { profile, save, clear } = useProfile();
  const { myOrders, clear: clearOrders } = useMyOrders();
  const { items } = useWishlist();
  const hasData = profile.name || profile.email || myOrders.length > 0;

  return (
    <div className="container page account-page">
      <header>
        <h1 className="page-title">{profile.name ? `Hello, ${profile.name.split(' ')[0]}` : 'Your account'}</h1>
        <p>No password needed. Your details are kept on this device and fill in checkout for you.</p>
      </header>

      <section aria-labelledby="account-details">
        <h2 id="account-details">Details</h2>
        <ProfileForm key={`${profile.name}|${profile.email}`} profile={profile} onSave={save} />
      </section>

      <section aria-labelledby="account-orders">
        <h2 id="account-orders">Recent orders</h2>
        {myOrders.length > 0 ? (
          <MyOrdersList references={myOrders.slice(0, RECENT)} />
        ) : (
          <p className="muted">Orders placed from this device show up here.</p>
        )}
        <div className="account-links">
          {myOrders.length > RECENT && (
            <Link to="/orders" className="text-link">
              All {myOrders.length} orders
            </Link>
          )}
          <Link to="/track-order" className="text-link">
            Find another order
          </Link>
        </div>
      </section>

      <section aria-labelledby="account-wishlist">
        <h2 id="account-wishlist">Wishlist</h2>
        <p className="muted">{items.length ? `${plural(items.length, 'product')} saved.` : 'Nothing saved yet.'}</p>
        <Link to="/wishlist" className="text-link">
          Open wishlist
        </Link>
      </section>

      {hasData && (
        <section aria-labelledby="account-forget">
          <h2 id="account-forget">On a shared device?</h2>
          <p className="muted">This removes your details and order list from this browser. The orders themselves stay.</p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              clear();
              clearOrders();
            }}
          >
            Forget me here
          </button>
        </section>
      )}
    </div>
  );
}

function ProfileForm({ profile, onSave }) {
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const unchanged = name.trim() === profile.name && email.trim() === profile.email;

  return (
    <form
      className="account-form"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ name: name.trim(), email: email.trim() });
      }}
    >
      <div className="field">
        <label htmlFor="account-name">Name</label>
        <input
          id="account-name"
          className="input"
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor="account-email">Email</label>
        <input
          id="account-email"
          className="input"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <button type="submit" className="btn btn-primary" disabled={unchanged}>
        {unchanged && profile.name ? 'Saved' : 'Save'}
      </button>
    </form>
  );
}
