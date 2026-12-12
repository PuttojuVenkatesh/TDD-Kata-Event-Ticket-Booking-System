export function canBook(event, now = new Date()) {
  return Number(event?.seats_available) > 0 && new Date(event?.starts_at) > now;
}

export function bookingCanCancel(booking, now = new Date()) {
  return booking?.status === 'confirmed' && new Date(booking?.starts_at) > now;
}

export function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

export function toSearchQuery(filters) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === undefined || value === null || String(value).trim() === '') continue;
    const normalized = key === 'from'
      ? `${value}T00:00:00.000Z`
      : key === 'to'
        ? `${value}T23:59:59.999Z`
        : value;
    query.set(key, normalized);
  }
  const serialized = query.toString();
  return serialized ? `?${serialized}` : '';
}
