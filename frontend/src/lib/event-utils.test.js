import { describe, expect, it } from 'vitest';
import { bookingCanCancel, canBook, formatMoney, toSearchQuery } from './event-utils.js';

const now = new Date('2030-01-01T12:00:00.000Z');

describe('event booking rules', () => {
  it('allows booking only for future events with available seats', () => {
    expect(canBook({ starts_at: '2030-01-02T12:00:00Z', seats_available: 5 }, now)).toBe(true);
    expect(canBook({ starts_at: '2030-01-02T12:00:00Z', seats_available: 0 }, now)).toBe(false);
    expect(canBook({ starts_at: '2030-01-01T11:59:00Z', seats_available: 5 }, now)).toBe(false);
  });

  it('allows cancellation only for confirmed bookings before the event starts', () => {
    expect(bookingCanCancel({ status: 'confirmed', starts_at: '2030-01-02T12:00:00Z' }, now)).toBe(true);
    expect(bookingCanCancel({ status: 'cancelled', starts_at: '2030-01-02T12:00:00Z' }, now)).toBe(false);
    expect(bookingCanCancel({ status: 'confirmed', starts_at: '2030-01-01T11:59:00Z' }, now)).toBe(false);
  });
});

it('formats price and serializes only populated search filters', () => {
  expect(formatMoney('42.50')).toContain('42.50');
  expect(toSearchQuery({ name: 'jazz', category: '', from: '', min_price: '20' })).toBe('?name=jazz&min_price=20');
});