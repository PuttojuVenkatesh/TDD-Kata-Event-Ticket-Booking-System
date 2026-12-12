import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiRequest, getAuthToken, login } from './api.js';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('API client', () => {
  it('attaches the stored bearer token to protected requests', async () => {
    localStorage.setItem('event-booking-token', 'test-token');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ events: [] })
    }));

    await apiRequest('/api/events');

    expect(fetch).toHaveBeenCalledWith('/api/events', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer test-token' })
    }));
  });

  it('surfaces the API error message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: { message: 'Not enough seats.' } })
    }));

    await expect(apiRequest('/api/events/1/book', { method: 'POST', body: { tickets: 2 } }))
      .rejects.toThrow('Not enough seats.');
  });

  it('persists the returned token on login', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ token: 'signed-token', user: { id: '1', role: 'user' } })
    }));

    await login('person@example.com', 'password123');

    expect(getAuthToken()).toBe('signed-token');
  });
});
