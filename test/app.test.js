import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';

const secret = 'test-secret-that-is-long-enough-for-tests';
const app = createApp({
  pool: { query: async () => ({ rows: [] }) },
  jwtSecret: secret
});

test('health endpoint responds without authentication', async () => {
  const response = await request(app).get('/healthz');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: 'ok' });
});

test('event endpoints require authentication', async () => {
  const response = await request(app).get('/api/events');
  assert.equal(response.status, 401);
  assert.equal(response.body.error.code, 'UNAUTHORIZED');
});

test('registration rejects weak passwords', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ email: 'person@example.com', password: 'short' });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.code, 'VALIDATION_ERROR');
});

test('regular users cannot create events', async () => {
  const token = jwt.sign({ role: 'user' }, secret, { subject: '7' });
  const response = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send({});
  assert.equal(response.status, 403);
  assert.equal(response.body.error.code, 'FORBIDDEN');
});

function bookingApp(seats) {
  const statements = [];
  const event = {
    id: '3',
    starts_at: new Date(Date.now() + 60_000).toISOString(),
    seats_available: seats,
    ticket_price: '19.99'
  };
  const client = {
    async query(sql, values) {
      statements.push(sql);
      if (sql.includes('SELECT * FROM events')) return { rows: [event] };
      if (sql.includes('INSERT INTO bookings')) {
        return { rows: [{ id: '11', user_id: '7', event_id: '3', tickets: values[2], total_price: '39.98', status: 'confirmed' }] };
      }
      return { rows: [] };
    },
    release() {}
  };
  const pool = {
    connect: async () => client,
    query: async () => ({ rows: [] })
  };
  const token = jwt.sign({ role: 'user' }, secret, { subject: '7' });
  return { app: createApp({ pool, jwtSecret: secret }), token, statements };
}

test('booking saves total price and commits the seat update', async () => {
  const { app: bookingApi, token, statements } = bookingApp(5);
  const response = await request(bookingApi)
    .post('/api/events/3/book')
    .set('Authorization', `Bearer ${token}`)
    .send({ tickets: 2 });
  assert.equal(response.status, 201);
  assert.equal(response.body.booking.total_price, '39.98');
  assert.ok(statements.some((sql) => sql.includes('ticket_price * $3::integer')));
  assert.ok(statements.includes('COMMIT'));
  assert.ok(statements.some((sql) => sql.includes('seats_available = seats_available -')));
});

test('overselling is rejected and the transaction rolls back without updating seats', async () => {
  const { app: bookingApi, token, statements } = bookingApp(1);
  const response = await request(bookingApi)
    .post('/api/events/3/book')
    .set('Authorization', `Bearer ${token}`)
    .send({ tickets: 2 });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.code, 'INSUFFICIENT_SEATS');
  assert.ok(statements.includes('ROLLBACK'));
  assert.equal(statements.some((sql) => sql.includes('UPDATE events')), false);
});
