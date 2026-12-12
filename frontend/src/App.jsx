import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp, ArrowRight, CalendarDays, Check, ChevronDown, CircleUserRound,
  Clock3, Compass, LayoutDashboard, LogIn, LogOut, MapPin, Plus,
  Search, SlidersHorizontal, Sparkles, Ticket, X
} from 'lucide-react';
import {
  addSeats, bookEvent, cancelBooking, clearSession, createEvent, deleteEvent,
  getCurrentUser, getMyBookings, listEvents, login, register, searchEvents, updateEvent
} from './lib/api.js';
import { bookingCanCancel, canBook, formatMoney } from './lib/event-utils.js';

const categories = [
  { value: 'concert', label: 'Music & concerts', icon: '♫' },
  { value: 'conference', label: 'Technology', icon: '⌘' },
  { value: 'workshop', label: 'Workshops', icon: '✳' },
  { value: 'sports', label: 'Sports', icon: '↗' },
  { value: 'theatre', label: 'Arts & culture', icon: '◈' },
  { value: 'other', label: 'More experiences', icon: '✦' }
];

const photos = {
  concert: 'photo-1501386761578-eac5c94b800a',
  conference: 'photo-1540575467063-178a50c2df87',
  sports: 'photo-1522778119026-d647f0596c20',
  theatre: 'photo-1503095396549-807759245b35',
  workshop: 'photo-1524758631624-e2822e304c36',
  other: 'photo-1511795409834-ef04bbd61622'
};

function eventPhoto(category) {
  const photo = photos[category] || photos.other;
  return `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=1000&q=85`;
}

function prettyDate(date, options = { month: 'short', day: 'numeric', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-US', options).format(new Date(date));
}

function Header({ user, page, onNavigate, onLogin, onSignup, onLogout }) {
  return (
    <header className="topbar">
      <a className="brand" href="#" onClick={(event) => { event.preventDefault(); onNavigate('events'); }}>
        <span className="brand-mark"><CalendarDays size={18} strokeWidth={2.5} /></span>
        <span>venu<span className="brand-period">.</span></span>
      </a>
      <nav className="main-nav" aria-label="Main navigation">
        <button className={page === 'events' ? 'nav-link active' : 'nav-link'} onClick={() => onNavigate('events')}>Explore</button>
        <button className="nav-link" onClick={() => onNavigate('events', 'categories')}>Categories</button>
        {user && <button className={page === 'bookings' ? 'nav-link active' : 'nav-link'} onClick={() => onNavigate('bookings')}>My bookings</button>}
        {user?.role === 'admin' && (
          <button className={page === 'admin' ? 'nav-link active' : 'nav-link'} onClick={() => onNavigate('admin')}>
            <LayoutDashboard size={15} /> Admin
          </button>
        )}
      </nav>
      <div className="top-actions">
        {user ? (
          <>
            <span className="user-chip"><CircleUserRound size={17} /> {user.email}</span>
            <button className="icon-button logout-button" onClick={onLogout} aria-label="Log out"><LogOut size={17} /></button>
          </>
        ) : (
          <>
            <button className="button button-quiet button-small" onClick={onLogin}>Log in</button>
            <button className="button button-primary button-small" onClick={onSignup}>Create account <ArrowRight size={15} /></button>
          </>
        )}
      </div>
    </header>
  );
}

function SearchPanel({ filters, onChange, onSubmit, onReset, busy }) {
  return (
    <form className="search-panel" onSubmit={onSubmit}>
      <label className="search-field search-keyword">
        <Search size={18} />
        <input aria-label="Search events" placeholder="Search events, artists, or venues..." value={filters.name} onChange={(event) => onChange('name', event.target.value)} />
      </label>
      <label className="search-field select-field">
        <Compass size={17} />
        <select aria-label="Filter by category" value={filters.category} onChange={(event) => onChange('category', event.target.value)}>
          <option value="">All categories</option>
          {categories.map((category) => <option key={category.value} value={category.value}>{category.label}</option>)}
        </select>
        <ChevronDown size={15} />
      </label>
      <label className="search-field date-field">
        <CalendarDays size={17} />
        <input aria-label="Starting date" type="date" value={filters.from} onChange={(event) => onChange('from', event.target.value)} />
      </label>
      <button className="button button-primary search-submit" type="submit" disabled={busy}><Search size={16} /> Search</button>
      <details className="advanced-search">
        <summary><SlidersHorizontal size={14} /> Filters</summary>
        <div className="advanced-fields">
          <label>Venue<input aria-label="Filter by venue" value={filters.venue} onChange={(event) => onChange('venue', event.target.value)} placeholder="Any venue" /></label>
          <label>Through<input aria-label="Ending date" type="date" value={filters.to} onChange={(event) => onChange('to', event.target.value)} /></label>
          <label>Min price<input aria-label="Minimum price" type="number" min="0" step="0.01" value={filters.min_price} onChange={(event) => onChange('min_price', event.target.value)} placeholder="$0" /></label>
          <label>Max price<input aria-label="Maximum price" type="number" min="0" step="0.01" value={filters.max_price} onChange={(event) => onChange('max_price', event.target.value)} placeholder="No limit" /></label>
          <button type="button" className="advanced-clear" onClick={onReset}>Clear filters</button>
        </div>
      </details>
    </form>
  );
}

function EventCard({ event, index, onBook, user }) {
  const available = canBook(event);
  const status = Number(event.seats_available) <= 0
    ? 'Sold out'
    : available ? 'Tickets available' : 'Event ended';
  return (
    <article className={`event-card event-card-${index % 3}`}>
      <div className="event-image-wrap">
        <img className="event-image" src={eventPhoto(event.category)} alt="" loading="lazy" />
        <span className={available ? 'availability available' : 'availability unavailable'}>
          <span />{status}
        </span>
        <span className="image-date">{prettyDate(event.starts_at, { month: 'short', day: 'numeric' })}</span>
      </div>
      <div className="event-card-content">
        <div className="event-eyebrow">{event.category} <span>·</span> {event.venue}</div>
        <h3>{event.name}</h3>
        <p className="event-time"><Clock3 size={14} /> {prettyDate(event.starts_at, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
        <div className="event-card-bottom">
          <div className="event-price"><strong>{formatMoney(event.ticket_price)}</strong><span> / ticket</span></div>
          <button
            className={available ? 'button button-primary button-book' : 'button button-disabled button-book'}
            disabled={!available}
            onClick={() => onBook(event)}
            aria-label={available ? `Book tickets for ${event.name}` : status}
            title={!user && available ? 'Sign in to book tickets' : undefined}
          >
            <Ticket size={15} /> {available ? 'Book tickets' : status}
          </button>
        </div>
      </div>
    </article>
  );
}

function Hero({ onSearch, filters, onChange, onReset, busy, featured }) {
  return (
    <section className="hero">
      <div className="hero-copy">
        <div className="eyebrow-pill"><Sparkles size={13} /> MAKE ROOM FOR SOMETHING GOOD</div>
        <h1>Find your next<br /><span>great experience.</span></h1>
        <p>From live music to curious workshops, discover the moments that make a city feel alive.</p>
        <SearchPanel filters={filters} onChange={onChange} onSubmit={onSearch} onReset={onReset} busy={busy} />
        <div className="hero-note"><span className="avatar-stack"><i>J</i><i>M</i><i>A</i></span><span><strong>Good things happen together.</strong> Find your people, find your plans.</span></div>
      </div>
      <div className="hero-visual">
        <img src={eventPhoto(featured?.category || 'concert')} alt="" />
        <div className="hero-image-shade" />
        <div className="hero-caption">
          <span className="hero-caption-tag"><Sparkles size={12} /> EDITOR'S PICK</span>
          <h2>{featured?.name || 'Make tonight unforgettable'}</h2>
          <p><MapPin size={14} /> {featured?.venue || 'The best of your city, all in one place'}</p>
          {featured && <span className="hero-caption-price">{formatMoney(featured.ticket_price)} <small>/ ticket</small></span>}
        </div>
        <div className="floating-note"><span className="floating-note-icon"><Check size={14} /></span><span><b>Good plans, made easy</b><small>Book your next moment</small></span></div>
      </div>
    </section>
  );
}

function CategoryBar({ active, onSelect }) {
  return (
    <div className="category-list">
      {categories.map((category) => (
        <button className={active === category.value ? 'category-chip selected' : 'category-chip'} key={category.value} onClick={() => onSelect(category.value)}>
          <span className="category-icon">{category.icon}</span>{category.label}
        </button>
      ))}
    </div>
  );
}

function AuthDialog({ mode, onClose, onModeChange, onSubmit, busy, error }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const isSignup = mode === 'register';
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="dialog auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        <div className="dialog-icon"><CalendarDays size={21} /></div>
        <p className="dialog-eyebrow">WELCOME TO VENU</p>
        <h2 id="auth-title">{isSignup ? 'Make plans worth keeping.' : 'Good to see you again.'}</h2>
        <p className="dialog-subtitle">{isSignup ? 'Create an account to find and book your next experience.' : 'Sign in to explore events and manage your bookings.'}</p>
        <form onSubmit={(event) => { event.preventDefault(); onSubmit(email, password); }}>
          <label className="form-label">Email address<input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label className="form-label">Password<input autoComplete={isSignup ? 'new-password' : 'current-password'} type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary button-full" disabled={busy}>{busy ? 'Please wait…' : isSignup ? 'Create your account' : <><LogIn size={16} /> Log in</>}</button>
        </form>
        <p className="auth-switch">{isSignup ? 'Already have an account?' : 'New to Venu?'} <button onClick={() => onModeChange(isSignup ? 'login' : 'register')}>{isSignup ? 'Log in' : 'Create account'}</button></p>
      </section>
    </div>
  );
}

function BookingDialog({ event, onClose, onSubmit, busy, error }) {
  const [tickets, setTickets] = useState(1);
  const total = (Number(event.ticket_price) * Number(tickets || 0)).toFixed(2);
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="dialog booking-dialog" role="dialog" aria-modal="true" aria-labelledby="booking-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        <div className="booking-cover"><img src={eventPhoto(event.category)} alt="" /></div>
        <p className="dialog-eyebrow">{event.category} · {event.venue}</p>
        <h2 id="booking-title">{event.name}</h2>
        <p className="dialog-subtitle"><CalendarDays size={15} /> {prettyDate(event.starts_at, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })}</p>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(Number(tickets)); }}>
          <label className="form-label ticket-count-label">Tickets <span>{event.seats_available} available</span>
            <input aria-label="Number of tickets" type="number" min="1" max={event.seats_available} value={tickets} onChange={(e) => setTickets(e.target.value)} required />
          </label>
          <div className="booking-total"><span>Total</span><strong>{formatMoney(total)}</strong></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary button-full" disabled={busy || Number(tickets) < 1 || Number(tickets) > event.seats_available}>
            {busy ? 'Booking…' : <>Confirm booking <ArrowRight size={16} /></>}
          </button>
        </form>
        <p className="secure-note"><Check size={13} /> Your booking is confirmed instantly.</p>
      </section>
    </div>
  );
}

function EventDialog({ event, onClose, onSubmit, busy, error }) {
  const editing = Boolean(event?.id);
  const toLocalInput = (value) => {
    if (!value) return '';
    const date = new Date(value);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 16);
  };
  const [form, setForm] = useState(() => ({
    event_code: event?.event_code || '',
    name: event?.name || '',
    venue: event?.venue || '',
    category: event?.category || 'concert',
    starts_at: toLocalInput(event?.starts_at),
    ticket_price: event?.ticket_price ?? '',
    seats_available: event?.seats_available ?? 0
  }));
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="dialog event-dialog" role="dialog" aria-modal="true" aria-labelledby="event-dialog-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        <p className="dialog-eyebrow">EVENT MANAGEMENT</p>
        <h2 id="event-dialog-title">{editing ? 'Edit event' : 'Create an event'}</h2>
        <p className="dialog-subtitle">Add the details people need to find their next great experience.</p>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit({ ...form, starts_at: new Date(form.starts_at).toISOString(), ticket_price: Number(form.ticket_price), seats_available: Number(form.seats_available) }); }}>
          <div className="form-grid">
            <label className="form-label">Event code<input required value={form.event_code} onChange={(e) => change('event_code', e.target.value)} placeholder="EVT-2026-01" /></label>
            <label className="form-label">Event name<input required value={form.name} onChange={(e) => change('name', e.target.value)} placeholder="An evening to remember" /></label>
            <label className="form-label">Venue<input required value={form.venue} onChange={(e) => change('venue', e.target.value)} placeholder="Venue name" /></label>
            <label className="form-label">Category<select value={form.category} onChange={(e) => change('category', e.target.value)}>{['concert', 'conference', 'workshop', 'sports', 'theatre', 'other'].map((item) => <option key={item} value={item}>{item[0].toUpperCase() + item.slice(1)}</option>)}</select></label>
            <label className="form-label">Date & time<input required type="datetime-local" value={form.starts_at} onChange={(e) => change('starts_at', e.target.value)} /></label>
            <label className="form-label">Ticket price ($)<input required type="number" min="0" step="0.01" value={form.ticket_price} onChange={(e) => change('ticket_price', e.target.value)} /></label>
            <label className="form-label form-grid-wide">Available seats<input required type="number" min="0" step="1" value={form.seats_available} onChange={(e) => change('seats_available', e.target.value)} /></label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="dialog-actions"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create event'}</button></div>
        </form>
      </section>
    </div>
  );
}

function SeatsDialog({ event, onClose, onSubmit, busy, error }) {
  const [seats, setSeats] = useState(10);
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="dialog seats-dialog" role="dialog" aria-modal="true" aria-labelledby="seats-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close dialog"><X size={19} /></button>
        <div className="dialog-icon"><Plus size={20} /></div>
        <p className="dialog-eyebrow">INVENTORY</p>
        <h2 id="seats-title">Add seats</h2>
        <p className="dialog-subtitle">Add more availability for <strong>{event.name}</strong>.</p>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(Number(seats)); }}>
          <label className="form-label">Number of seats<input type="number" min="1" step="1" value={seats} onChange={(e) => setSeats(e.target.value)} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary button-full" disabled={busy || Number(seats) < 1}>{busy ? 'Adding…' : 'Add seats'}</button>
        </form>
      </section>
    </div>
  );
}

function AdminPage({ events, onCreate, onEdit, onDelete, onAddSeats }) {
  const totalSeats = events.reduce((total, event) => total + Number(event.seats_available || 0), 0);
  return (
    <main className="page-shell admin-page">
      <div className="page-heading-row">
        <div><p className="eyebrow-text">YOUR VENUE, AT A GLANCE</p><h1>Admin overview</h1><p className="section-description">Manage events and keep every experience running smoothly.</p></div>
        <button className="button button-primary" onClick={onCreate}><Plus size={17} /> Add an event</button>
      </div>
      <div className="stats-grid">
        <div className="stat-card"><span className="stat-icon violet"><CalendarDays size={18} /></span><span className="stat-label">Upcoming events</span><strong>{events.length}</strong><small>Ready to discover</small></div>
        <div className="stat-card"><span className="stat-icon mint"><Ticket size={18} /></span><span className="stat-label">Tickets available</span><strong>{totalSeats.toLocaleString()}</strong><small>Across all events</small></div>
        <div className="stat-card"><span className="stat-icon peach"><MapPin size={18} /></span><span className="stat-label">Venues</span><strong>{new Set(events.map((event) => event.venue)).size}</strong><small>Places to gather</small></div>
        <div className="stat-card"><span className="stat-icon blue"><Sparkles size={18} /></span><span className="stat-label">Categories</span><strong>{new Set(events.map((event) => event.category)).size}</strong><small>Ways to spend a day</small></div>
      </div>
      <section className="admin-table-card">
        <div className="table-heading"><div><h2>Manage events</h2><p>Update event details, availability, or remove an event.</p></div><span className="table-count">{events.length} events</span></div>
        {events.length ? (
          <div className="table-scroll"><table><thead><tr><th>Event</th><th>Date & venue</th><th>Price</th><th>Available</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{events.map((event) => <tr key={event.id}>
              <td><div className="table-event"><img src={eventPhoto(event.category)} alt="" /><span><b>{event.name}</b><small>{event.event_code}</small></span></div></td>
              <td><span>{prettyDate(event.starts_at, { month: 'short', day: 'numeric', year: 'numeric' })}</span><small className="table-secondary">{event.venue}</small></td>
              <td>{formatMoney(event.ticket_price)}</td>
              <td><span className="seat-pill">{event.seats_available} seats</span></td>
              <td><div className="table-actions"><button className="table-action" onClick={() => onAddSeats(event)} aria-label={`Add seats for ${event.name}`}><Plus size={15} /></button><button className="table-action" onClick={() => onEdit(event)} aria-label={`Edit ${event.name}`}>Edit</button><button className="table-action danger" onClick={() => onDelete(event)} aria-label={`Delete ${event.name}`}>Delete</button></div></td>
            </tr>)}</tbody>
          </table></div>
        ) : <div className="empty-state"><span className="empty-icon"><CalendarDays size={22} /></span><h3>Your next event starts here</h3><p>Create an event to start welcoming people in.</p><button className="button button-primary" onClick={onCreate}><Plus size={16} /> Add your first event</button></div>}
      </section>
      <div className="admin-tip"><Sparkles size={17} /><span><b>A little note:</b> Events with clear names, dates, and venues make it easier for people to find their next favorite thing.</span></div>
    </main>
  );
}

function BookingsPage({ bookings, onCancel, busyId }) {
  const confirmed = bookings.filter((booking) => booking.status === 'confirmed').length;
  return (
    <main className="page-shell bookings-page">
      <div className="page-heading-row">
        <div><p className="eyebrow-text">YOUR PLANS, ALL TOGETHER</p><h1>My bookings</h1><p className="section-description">Every good plan starts with a ticket.</p></div>
        <div className="booking-summary"><span><Ticket size={16} /></span><b>{confirmed}</b> upcoming booking{confirmed === 1 ? '' : 's'}</div>
      </div>
      {bookings.length ? <div className="booking-list">{bookings.map((booking) => {
        const cancelable = bookingCanCancel(booking);
        return <article className="booking-row" key={booking.id}>
          <div className="booking-thumb"><img src={eventPhoto(booking.category || 'other')} alt="" /><span>{prettyDate(booking.starts_at, { month: 'short', day: 'numeric' })}</span></div>
          <div className="booking-info"><span className={`status-label ${booking.status}`}>{booking.status}</span><h2>{booking.event_name}</h2><p><MapPin size={14} /> {booking.venue} <span>·</span> {prettyDate(booking.starts_at, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</p></div>
          <div className="booking-meta"><span>{booking.tickets} {Number(booking.tickets) === 1 ? 'ticket' : 'tickets'}</span><strong>{formatMoney(booking.total_price)}</strong><small>Booked {prettyDate(booking.booked_at)}</small></div>
          <div className="booking-action">{cancelable ? <button className="button button-outline cancel-button" onClick={() => onCancel(booking)} disabled={busyId === booking.id}>{busyId === booking.id ? 'Cancelling…' : 'Cancel booking'}</button> : <span className="cancel-unavailable">{booking.status === 'cancelled' ? 'Cancelled' : 'Event has started'}</span>}</div>
        </article>;
      })}</div> : <div className="empty-state booking-empty"><span className="empty-icon"><Ticket size={22} /></span><h3>No bookings just yet</h3><p>Your next favorite memory is out there waiting.</p><button className="button button-primary" onClick={() => window.dispatchEvent(new CustomEvent('venu:navigate-events'))}>Explore events <ArrowRight size={15} /></button></div>}
      <div className="booking-help"><Sparkles size={17} /><span>Plans change. You can cancel a confirmed booking any time before the event starts.</span></div>
    </main>
  );
}

function Footer({ onNavigate }) {
  return <footer className="footer"><div className="footer-main"><div className="footer-brand"><a className="brand" href="#" onClick={(e) => { e.preventDefault(); onNavigate('events'); }}><span className="brand-mark"><CalendarDays size={17} /></span><span>venu<span className="brand-period">.</span></span></a><p>Find your people.<br />Make a little more of today.</p></div><div className="footer-links"><div><b>Discover</b><button onClick={() => onNavigate('events')}>Explore events</button><button onClick={() => onNavigate('events', 'categories')}>Categories</button></div><div><b>Your account</b><button onClick={() => onNavigate('bookings')}>My bookings</button><span>For event organizers</span></div><div><b>Need a hand?</b><span>Help center</span><span>Contact us</span></div></div></div><div className="footer-bottom"><span>© 2026 Venu. Made for moments that matter.</span><span>Good plans live here <span className="footer-heart">♥</span></span></div></footer>;
}

function App() {
  const [user, setUser] = useState(getCurrentUser);
  const [page, setPage] = useState('events');
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [filters, setFilters] = useState({ name: '', venue: '', category: '', from: '', to: '', min_price: '', max_price: '' });
  const [appliedFilters, setAppliedFilters] = useState({});
  const [loading, setLoading] = useState(Boolean(getCurrentUser()));
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const [authMode, setAuthMode] = useState('');
  const [authError, setAuthError] = useState('');
  const [bookingEvent, setBookingEvent] = useState(null);
  const [bookingError, setBookingError] = useState('');
  const [eventDialog, setEventDialog] = useState(null);
  const [seatsDialog, setSeatsDialog] = useState(null);
  const isAdmin = user?.role === 'admin';
  const hasFilters = Object.values(appliedFilters).some(Boolean);

  const loadEvents = useCallback(async (searchFilters = {}) => {
    if (!user) {
      setEvents([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const results = Object.values(searchFilters).some(Boolean)
        ? await searchEvents(searchFilters)
        : await listEvents();
      setEvents(results);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  const loadBookings = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError('');
    try {
      setBookings(await getMyBookings());
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) void loadEvents(appliedFilters);
    else { setEvents([]); setLoading(false); }
  }, [user, loadEvents, appliedFilters]);

  useEffect(() => {
    if (page === 'bookings') void loadBookings();
  }, [page, loadBookings]);

  useEffect(() => {
    const handleExplore = () => setPage('events');
    window.addEventListener('venu:navigate-events', handleExplore);
    return () => window.removeEventListener('venu:navigate-events', handleExplore);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(() => setToast(''), 3500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const featured = useMemo(() => events.slice(0, 3), [events]);
  const pageNavigate = (nextPage, anchor) => {
    if (nextPage === 'bookings' && !user) { setAuthMode('login'); return; }
    if (nextPage === 'admin' && !isAdmin) return;
    setPage(nextPage);
    if (anchor) window.setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: 'smooth' }), 0);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }));
  const handleSearch = async (event) => {
    event.preventDefault();
    if (!user) { setAuthMode('login'); return; }
    const next = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
    setAppliedFilters(next);
    setPage('events');
  };
  const resetSearch = () => {
    setFilters({ name: '', venue: '', category: '', from: '', to: '', min_price: '', max_price: '' });
    setAppliedFilters({});
  };
  const handleCategory = (category) => {
    const nextFilters = category ? { ...appliedFilters, category } : Object.fromEntries(Object.entries(appliedFilters).filter(([key]) => key !== 'category'));
    setFilters((current) => ({ ...current, category }));
    setAppliedFilters(nextFilters);
    setPage('events');
  };
  const handleAuth = async (email, password) => {
    setBusy(true);
    setAuthError('');
    try {
      const account = authMode === 'register' ? await register(email, password) : await login(email, password);
      setUser(account);
      setPage('events');
      setAuthMode('');
      setToast(`Welcome${account.email ? `, ${account.email.split('@')[0]}` : ''}!`);
    } catch (requestError) {
      setAuthError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  const handleLogout = () => {
    clearSession();
    setUser(null);
    setEvents([]);
    setBookings([]);
    setPage('events');
    setToast('You have been signed out.');
  };
  const handleBook = (event) => {
    if (!user) { setAuthMode('login'); return; }
    setBookingError('');
    setBookingEvent(event);
  };
  const submitBooking = async (tickets) => {
    setBusy(true);
    setBookingError('');
    try {
      await bookEvent(bookingEvent.id, tickets);
      setBookingEvent(null);
      setToast('Your tickets are confirmed. Have a wonderful time!');
      await loadEvents(appliedFilters);
      if (page === 'bookings') await loadBookings();
    } catch (requestError) {
      setBookingError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  const submitEvent = async (eventData) => {
    setBusy(true);
    setError('');
    try {
      if (eventDialog?.id) await updateEvent(eventDialog.id, eventData);
      else await createEvent(eventData);
      setEventDialog(null);
      setToast(eventDialog?.id ? 'Event details updated.' : 'Your event is live.');
      await loadEvents(appliedFilters);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  const removeEvent = async (event) => {
    if (!window.confirm(`Delete "${event.name}"? Events with existing bookings cannot be deleted.`)) return;
    setBusyId(event.id);
    try {
      await deleteEvent(event.id);
      setToast('Event removed.');
      await loadEvents(appliedFilters);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId(null);
    }
  };
  const submitSeats = async (seats) => {
    setBusy(true);
    setError('');
    try {
      await addSeats(seatsDialog.id, seats);
      setSeatsDialog(null);
      setToast(`${seats} seats added.`);
      await loadEvents(appliedFilters);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };
  const handleCancel = async (booking) => {
    if (!window.confirm(`Cancel your booking for "${booking.event_name}"?`)) return;
    setBusyId(booking.id);
    try {
      await cancelBooking(booking.id);
      setToast('Booking cancelled. Your seats have been returned.');
      await loadBookings();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="app">
      <Header user={user} page={page} onNavigate={pageNavigate} onLogin={() => { setAuthError(''); setAuthMode('login'); }} onSignup={() => { setAuthError(''); setAuthMode('register'); }} onLogout={handleLogout} />
      {page === 'events' && (
        <>
          <main>
            <Hero onSearch={handleSearch} filters={filters} onChange={updateFilter} onReset={resetSearch} busy={loading} featured={featured[0]} />
            <section className="content-section featured-section">
              <div className="section-heading"><div><p className="eyebrow-text">A GOOD PLACE TO START</p><h2>Featured experiences</h2><p className="section-description">A few handpicked ways to make the most of your time.</p></div><button className="text-link" onClick={() => document.getElementById('upcoming')?.scrollIntoView({ behavior: 'smooth' })}>See all events <ArrowRight size={15} /></button></div>
              {error && <div className="notice notice-error" role="alert">{error}</div>}
              {!user ? <div className="sign-in-prompt"><span className="empty-icon"><Ticket size={21} /></span><div><b>Sign in to discover what's happening.</b><p>Your next favorite experience is a few clicks away.</p></div><button className="button button-primary" onClick={() => setAuthMode('login')}>Log in to explore <ArrowRight size={15} /></button></div>
                : loading && events.length === 0 ? <div className="loading-grid"><span /><span /><span /></div>
                  : events.length ? <div className="event-grid featured-grid">{featured.map((event, index) => <EventCard key={event.id} event={event} index={index} onBook={handleBook} user={user} />)}</div>
                    : <div className="empty-inline"><Sparkles size={18} /> Nothing featured yet — check back soon.</div>}
            </section>
            <section className="category-section" id="categories">
              <div className="section-heading compact-heading"><div><p className="eyebrow-text">FOLLOW YOUR CURIOSITY</p><h2>Browse by category</h2></div><SlidersHorizontal size={19} className="heading-decoration" /></div>
              <CategoryBar active={filters.category} onSelect={handleCategory} />
            </section>
            <section className="content-section upcoming-section" id="upcoming">
              <div className="section-heading upcoming-heading"><div><p className="eyebrow-text">MAKE A PLAN</p><h2>{hasFilters ? 'Events for you' : 'Upcoming events'}</h2><p className="section-description">{hasFilters ? 'Here are the experiences matching your search.' : 'Good things are happening near you.'}</p></div><div className="sort-hint"><ArrowDownUp size={14} /> Soonest first</div></div>
              {error && <div className="notice notice-error" role="alert">{error}</div>}
              {!user ? <div className="event-grid ghost-grid"><div className="ghost-card"><div className="ghost-image" /><span className="ghost-line short" /><span className="ghost-line" /><span className="ghost-line medium" /></div><div className="ghost-card"><div className="ghost-image" /><span className="ghost-line short" /><span className="ghost-line" /><span className="ghost-line medium" /></div><div className="ghost-card"><div className="ghost-image" /><span className="ghost-line short" /><span className="ghost-line" /><span className="ghost-line medium" /></div><p className="ghost-caption">Log in to see upcoming experiences</p></div>
                : loading && events.length === 0 ? <div className="loading-grid"><span /><span /><span /></div>
                  : events.length ? <div className="event-grid">{events.map((event, index) => <EventCard key={event.id} event={event} index={index} onBook={handleBook} user={user} />)}</div>
                    : <div className="empty-state event-empty"><span className="empty-icon"><Search size={22} /></span><h3>No events found</h3><p>{hasFilters ? 'Try adjusting your filters or clearing your search.' : 'There are no upcoming events just yet.'}</p>{hasFilters && <button className="button button-outline" onClick={resetSearch}>Clear filters</button>}{isAdmin && <button className="button button-primary" onClick={() => setEventDialog({})}><Plus size={15} /> Add an event</button>}</div>}
            </section>
          </main>
          <Footer onNavigate={pageNavigate} />
        </>
      )}
      {page === 'admin' && isAdmin && <><AdminPage events={events} onCreate={() => setEventDialog({})} onEdit={setEventDialog} onDelete={removeEvent} onAddSeats={setSeatsDialog} /><Footer onNavigate={pageNavigate} /></>}
      {page === 'bookings' && user && !loading && !error && <><BookingsPage bookings={bookings} onCancel={handleCancel} busyId={busyId} /><Footer onNavigate={pageNavigate} /></>}
      {page === 'bookings' && user && loading && <main className="page-shell"><div className="loading-grid"><span /><span /></div></main>}
      {page === 'bookings' && user && !loading && error && <main className="page-shell"><div className="notice notice-error" role="alert">{error}</div><button className="button button-outline" onClick={loadBookings}>Try again</button></main>}
      {page === 'admin' && error && <div className="global-error notice notice-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button></div>}
      {authMode && <AuthDialog mode={authMode} onClose={() => setAuthMode('')} onModeChange={(mode) => { setAuthError(''); setAuthMode(mode); }} onSubmit={handleAuth} busy={busy} error={authError} />}
      {bookingEvent && <BookingDialog event={bookingEvent} onClose={() => setBookingEvent(null)} onSubmit={submitBooking} busy={busy} error={bookingError} />}
      {eventDialog && <EventDialog event={eventDialog} onClose={() => setEventDialog(null)} onSubmit={submitEvent} busy={busy} error={error} />}
      {seatsDialog && <SeatsDialog event={seatsDialog} onClose={() => setSeatsDialog(null)} onSubmit={submitSeats} busy={busy} error={error} />}
      {toast && <div className="toast" role="status"><span><Check size={16} /></span>{toast}<button onClick={() => setToast('')} aria-label="Dismiss notification"><X size={15} /></button></div>}
    </div>
  );
}

export default App;
