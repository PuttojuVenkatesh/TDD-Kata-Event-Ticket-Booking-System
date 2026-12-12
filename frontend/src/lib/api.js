import { toSearchQuery } from './event-utils.js';

const TOKEN_KEY = 'event-booking-token';
const USER_KEY = 'event-booking-user';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function getCurrentUser() {
  try {
    const user = localStorage.getItem(USER_KEY);
    return user ? JSON.parse(user) : null;
  } catch {
    return null;
  }
}

function saveSession({ token, user }) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
  return user;
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest(path, options = {}) {
  const headers = { Accept: 'application/json', ...options.headers };
  const token = getAuthToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(path, {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  });
  if (response.status === 204) return null;

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload?.error?.message || 'Something went wrong. Please try again.');
    error.status = response.status;
    error.code = payload?.error?.code;
    throw error;
  }
  return payload;
}

export async function login(email, password) {
  const session = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email, password }
  });
  return saveSession(session);
}

export async function register(email, password) {
  const session = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: { email, password }
  });
  return saveSession(session);
}

export async function listEvents() {
  const { events } = await apiRequest('/api/events');
  return events;
}

export async function searchEvents(filters) {
  const { events } = await apiRequest(`/api/events/search${toSearchQuery(filters)}`);
  return events;
}

export async function createEvent(event) {
  return apiRequest('/api/events', { method: 'POST', body: event });
}

export async function updateEvent(id, event) {
  return apiRequest(`/api/events/${id}`, { method: 'PUT', body: event });
}

export async function deleteEvent(id) {
  return apiRequest(`/api/events/${id}`, { method: 'DELETE' });
}

export async function addSeats(id, seats) {
  return apiRequest(`/api/events/${id}/add-seats`, { method: 'POST', body: { seats } });
}

export async function bookEvent(id, tickets) {
  return apiRequest(`/api/events/${id}/book`, { method: 'POST', body: { tickets } });
}

export async function getMyBookings() {
  const { bookings } = await apiRequest('/api/bookings/me');
  return bookings;
}

export async function cancelBooking(id) {
  return apiRequest(`/api/bookings/${id}/cancel`, { method: 'POST' });
}
