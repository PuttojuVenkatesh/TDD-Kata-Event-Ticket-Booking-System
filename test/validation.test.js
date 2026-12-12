import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEventInput, validatePositiveInteger, validateSearch } from '../src/validation.js';

test('validates and normalizes event input', () => {
  const event = validateEventInput({
    event_code: 'EV-1',
    name: 'Live show',
    venue: 'Main Hall',
    category: 'concert',
    starts_at: '2030-01-01T20:00:00Z',
    ticket_price: 12.5,
    seats_available: 10
  });
  assert.equal(event.ticket_price, '12.50');
  assert.equal(event.starts_at, '2030-01-01T20:00:00.000Z');
});

test('rejects fractional, zero, and negative ticket counts', () => {
  for (const value of [0, -1, 1.5, '2']) {
    assert.throws(() => validatePositiveInteger(value, 'tickets'), /whole number/);
  }
});

test('rejects reversed search ranges', () => {
  assert.throws(
    () => validateSearch({ min_price: '20', max_price: '10' }),
    /min_price must be less than or equal to max_price/
  );
});
