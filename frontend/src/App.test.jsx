import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App.jsx';
import { getCurrentUser, getMyBookings, listEvents } from './lib/api.js';

vi.mock('./lib/api.js', () => ({
  addSeats: vi.fn(),
  bookEvent: vi.fn(),
  cancelBooking: vi.fn(),
  clearSession: vi.fn(),
  createEvent: vi.fn(),
  deleteEvent: vi.fn(),
  getCurrentUser: vi.fn(),
  getMyBookings: vi.fn(),
  listEvents: vi.fn(),
  login: vi.fn(),
  register: vi.fn(),
  searchEvents: vi.fn(),
  updateEvent: vi.fn()
}));

const future = new Date(Date.now() + 86_400_000).toISOString();
const past = new Date(Date.now() - 86_400_000).toISOString();

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  getCurrentUser.mockReturnValue({ id: '7', email: 'guest@example.com', role: 'user' });
  listEvents.mockResolvedValue([
    { id: '1', name: 'Night Rhythm', event_code: 'MUSIC-01', venue: 'The Grand Hall', category: 'concert', starts_at: future, ticket_price: '35.00', seats_available: 12 },
    { id: '2', name: 'Sold Out Showcase', event_code: 'MUSIC-02', venue: 'Studio 2', category: 'concert', starts_at: future, ticket_price: '20.00', seats_available: 0 },
    { id: '3', name: 'Yesterday Live', event_code: 'MUSIC-03', venue: 'Old Town', category: 'concert', starts_at: past, ticket_price: '20.00', seats_available: 4 }
  ]);
});

afterEach(() => vi.restoreAllMocks());

describe('event discovery', () => {
  it('disables booking for sold-out and already-started events', async () => {
    render(<App />);
    expect(await screen.findAllByText('Night Rhythm')).toHaveLength(3);
    await waitFor(() => expect(listEvents).toHaveBeenCalled());
    expect(screen.getAllByRole('button', { name: 'Sold out' }).every((button) => button.disabled)).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Event ended' }).every((button) => button.disabled)).toBe(true);
  });

  it('opens the ticket selector for an available event', async () => {
    render(<App />);
    const buttons = await screen.findAllByRole('button', { name: 'Book tickets for Night Rhythm' });
    fireEvent.click(buttons[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Number of tickets')).toHaveAttribute('max', '12');
  });

  it('offers login before browsing when signed out', async () => {
    getCurrentUser.mockReturnValue(null);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(screen.getByRole('heading', { name: 'Good to see you again.' })).toBeInTheDocument();
  });

  it('lets admins open the event management form', async () => {
    getCurrentUser.mockReturnValue({ id: '1', email: 'admin@example.com', role: 'admin' });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Admin' }));
    expect(await screen.findByRole('heading', { name: 'Admin overview' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add an event' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('Create an event');
  });

  it('shows cancellation only for confirmed bookings before the event starts', async () => {
    getMyBookings.mockResolvedValue([
      { id: '1', event_name: 'Echoes in the Park', venue: 'City Garden', starts_at: future, booked_at: past, tickets: 2, total_price: '40.00', status: 'confirmed' },
      { id: '2', event_name: 'Yesterday Live', venue: 'Old Town', starts_at: past, booked_at: past, tickets: 1, total_price: '20.00', status: 'confirmed' }
    ]);
    render(<App />);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: 'My bookings' }));
    expect(await screen.findByText('Echoes in the Park')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Cancel booking' })).toHaveLength(1);
    expect(screen.getByText('Event has started')).toBeInTheDocument();
  });
});
