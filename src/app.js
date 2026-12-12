import express from 'express';
import { issueToken, hashPassword, verifyPassword, createAuthMiddleware, requireAdmin } from './auth.js';
import { AppError, asyncHandler } from './errors.js';
import {
  validateId,
  validateEventInput,
  validatePositiveInteger,
  validateSearch
} from './validation.js';

const publicUserFields = 'id, email, role, created_at';

function notFound(res, resource) {
  throw new AppError(404, 'NOT_FOUND', `${resource} was not found.`);
}

function buildSearchSql(filters) {
  const conditions = ['starts_at > NOW()'];
  const values = [];
  const add = (sql, value) => {
    values.push(value);
    conditions.push(sql.replace('?', `$${values.length}`));
  };
  if (filters.name) add('name ILIKE ?', `%${filters.name}%`);
  if (filters.venue) add('venue ILIKE ?', `%${filters.venue}%`);
  if (filters.category) add('category = ?', filters.category);
  if (filters.from) add('starts_at >= ?', filters.from);
  if (filters.to) add('starts_at <= ?', filters.to);
  if (filters.min_price) add('ticket_price >= ?', filters.min_price);
  if (filters.max_price) add('ticket_price <= ?', filters.max_price);
  return { text: `SELECT * FROM events WHERE ${conditions.join(' AND ')} ORDER BY starts_at`, values };
}

export function createApp({ pool, jwtSecret, jwtExpiresIn = '1d' }) {
  if (!pool || !jwtSecret) throw new Error('createApp requires a database pool and JWT secret.');
  const app = express();
  const authenticate = createAuthMiddleware(jwtSecret);
  app.use(express.json({ limit: '100kb' }));

  app.get('/healthz', asyncHandler(async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  }));

  app.post('/api/auth/register', asyncHandler(async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'A valid email is required.');
    }
    if (typeof password !== 'string' || password.length < 8) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Password must be at least 8 characters.');
    }
    const passwordHash = await hashPassword(password);
    let result;
    try {
      result = await pool.query(
        `INSERT INTO users (email, password_hash) VALUES ($1, $2)
         RETURNING ${publicUserFields}`,
        [email, passwordHash]
      );
    } catch (error) {
      if (error.code === '23505') throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'An account with this email already exists.');
      throw error;
    }
    const user = result.rows[0];
    res.status(201).json({ user, token: issueToken(user, jwtSecret, jwtExpiresIn) });
  }));

  app.post('/api/auth/login', asyncHandler(async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = req.body?.password;
    if (!email || typeof password !== 'string') {
      throw new AppError(400, 'VALIDATION_ERROR', 'Email and password are required.');
    }
    const { rows } = await pool.query('SELECT id, email, role, password_hash FROM users WHERE email = $1', [email]);
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    delete user.password_hash;
    res.json({ user, token: issueToken(user, jwtSecret, jwtExpiresIn) });
  }));

  app.get('/api/events/search', authenticate, asyncHandler(async (req, res) => {
    const { text, values } = buildSearchSql(validateSearch(req.query));
    const { rows } = await pool.query(text, values);
    res.json({ events: rows });
  }));

  app.get('/api/events', authenticate, asyncHandler(async (_req, res) => {
    const { rows } = await pool.query(
      'SELECT * FROM events WHERE starts_at > NOW() ORDER BY starts_at'
    );
    res.json({ events: rows });
  }));

  app.post('/api/events', authenticate, requireAdmin, asyncHandler(async (req, res) => {
    const event = validateEventInput(req.body);
    let result;
    try {
      result = await pool.query(
        `INSERT INTO events (event_code, name, venue, category, starts_at, ticket_price, seats_available)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [event.event_code, event.name, event.venue, event.category, event.starts_at, event.ticket_price, event.seats_available]
      );
    } catch (error) {
      if (error.code === '23505') throw new AppError(409, 'EVENT_CODE_ALREADY_EXISTS', 'An event with this event code already exists.');
      throw error;
    }
    res.status(201).json({ event: result.rows[0] });
  }));

  app.put('/api/events/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
    const id = validateId(req.params.id, 'Event ID');
    const event = validateEventInput(req.body, true);
    const fields = Object.keys(event);
    const values = fields.map((field) => event[field]);
    const assignments = fields.map((field, index) => `${field} = $${index + 1}`).join(', ');
    values.push(id);
    let result;
    try {
      result = await pool.query(
        `UPDATE events SET ${assignments} WHERE id = $${values.length} RETURNING *`,
        values
      );
    } catch (error) {
      if (error.code === '23505') throw new AppError(409, 'EVENT_CODE_ALREADY_EXISTS', 'An event with this event code already exists.');
      throw error;
    }
    if (!result.rows[0]) notFound(res, 'Event');
    res.json({ event: result.rows[0] });
  }));

  app.delete('/api/events/:id', authenticate, requireAdmin, asyncHandler(async (req, res) => {
    const id = validateId(req.params.id, 'Event ID');
    try {
      const result = await pool.query('DELETE FROM events WHERE id = $1 RETURNING id', [id]);
      if (!result.rows[0]) notFound(res, 'Event');
      res.status(204).end();
    } catch (error) {
      if (error.code === '23503') throw new AppError(409, 'EVENT_HAS_BOOKINGS', 'An event with bookings cannot be deleted.');
      throw error;
    }
  }));

  app.post('/api/events/:id/add-seats', authenticate, requireAdmin, asyncHandler(async (req, res) => {
    const id = validateId(req.params.id, 'Event ID');
    const seats = validatePositiveInteger(req.body?.seats, 'seats');
    const result = await pool.query(
      'UPDATE events SET seats_available = seats_available + $1 WHERE id = $2 RETURNING *',
      [seats, id]
    );
    if (!result.rows[0]) notFound(res, 'Event');
    res.json({ event: result.rows[0] });
  }));

  app.post('/api/events/:id/book', authenticate, asyncHandler(async (req, res) => {
    const eventId = validateId(req.params.id, 'Event ID');
    const tickets = validatePositiveInteger(req.body?.tickets, 'tickets');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const eventResult = await client.query('SELECT * FROM events WHERE id = $1 FOR UPDATE', [eventId]);
      const event = eventResult.rows[0];
      if (!event) notFound(res, 'Event');
      if (new Date(event.starts_at) <= new Date()) {
        throw new AppError(409, 'EVENT_ALREADY_STARTED', 'Past events cannot be booked.');
      }
      if (tickets > event.seats_available) {
        throw new AppError(409, 'INSUFFICIENT_SEATS', 'Requested tickets exceed the seats available.');
      }
      const bookingResult = await client.query(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price)
         SELECT $1, id, $3::integer, (ticket_price * $3::integer)::numeric(12, 2)
         FROM events WHERE id = $2 RETURNING *`,
        [req.user.id, eventId, tickets]
      );
      await client.query(
        'UPDATE events SET seats_available = seats_available - $1 WHERE id = $2',
        [tickets, eventId]
      );
      await client.query('COMMIT');
      res.status(201).json({ booking: bookingResult.rows[0] });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }));

  app.get('/api/bookings/me', authenticate, asyncHandler(async (req, res) => {
    const { rows } = await pool.query(
      `SELECT b.*, e.event_code, e.name AS event_name, e.venue, e.starts_at
       FROM bookings b JOIN events e ON e.id = b.event_id
       WHERE b.user_id = $1 ORDER BY b.booked_at DESC`,
      [req.user.id]
    );
    res.json({ bookings: rows });
  }));

  app.post('/api/bookings/:id/cancel', authenticate, asyncHandler(async (req, res) => {
    const bookingId = validateId(req.params.id, 'Booking ID');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query(
        `SELECT b.*, e.starts_at FROM bookings b
         JOIN events e ON e.id = b.event_id
         WHERE b.id = $1 FOR UPDATE OF b, e`,
        [bookingId]
      );
      const booking = result.rows[0];
      if (!booking) notFound(res, 'Booking');
      if (String(booking.user_id) !== req.user.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only cancel your own bookings.');
      }
      if (booking.status === 'cancelled') {
        throw new AppError(409, 'BOOKING_ALREADY_CANCELLED', 'This booking has already been cancelled.');
      }
      if (new Date(booking.starts_at) <= new Date()) {
        throw new AppError(409, 'EVENT_ALREADY_STARTED', 'Bookings cannot be cancelled after the event starts.');
      }
      const updated = await client.query(
        "UPDATE bookings SET status = 'cancelled' WHERE id = $1 RETURNING *",
        [bookingId]
      );
      await client.query(
        'UPDATE events SET seats_available = seats_available + $1 WHERE id = $2',
        [booking.tickets, booking.event_id]
      );
      await client.query('COMMIT');
      res.json({ booking: updated.rows[0] });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }));

  app.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'API route was not found.')));
  app.use((error, _req, res, _next) => {
    if (error instanceof SyntaxError && 'body' in error) {
      return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body contains invalid JSON.' } });
    }
    const status = error.status || 500;
    if (status >= 500) console.error(error);
    return res.status(status).json({
      error: {
        code: error.code || 'INTERNAL_SERVER_ERROR',
        message: status >= 500 ? 'An unexpected error occurred.' : error.message
      }
    });
  });
  return app;
}
