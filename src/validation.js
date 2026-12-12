import { AppError } from './errors.js';

const categories = new Set(['concert', 'conference', 'workshop', 'sports', 'theatre', 'other']);

function requireObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
}

function requiredText(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new AppError(400, 'VALIDATION_ERROR', `${field} is required and must be a non-empty string.`);
  }
  return value.trim();
}

function validDate(value, field) {
  if (typeof value !== 'string' || value.trim() === '' || Number.isNaN(Date.parse(value))) {
    throw new AppError(400, 'VALIDATION_ERROR', `${field} must be a valid date and time.`);
  }
  return new Date(value).toISOString();
}

function validPrice(value, field = 'ticket_price') {
  const parsed = Number(value);
  if (value === '' || value === null || !Number.isFinite(parsed) || parsed < 0 || !/^\d+(\.\d{1,2})?$/.test(String(value))) {
    throw new AppError(400, 'VALIDATION_ERROR', `${field} must be a non-negative amount with at most two decimal places.`);
  }
  return parsed.toFixed(2);
}

function validInteger(value, field, minimum) {
  if (!Number.isInteger(value) || value < minimum) {
    throw new AppError(400, 'VALIDATION_ERROR', `${field} must be a whole number of at least ${minimum}.`);
  }
  return value;
}

export function validateEventInput(body, partial = false) {
  requireObject(body);
  const fields = {
    event_code: (value) => requiredText(value, 'event_code'),
    name: (value) => requiredText(value, 'name'),
    venue: (value) => requiredText(value, 'venue'),
    category: (value) => {
      if (!categories.has(value)) {
        throw new AppError(400, 'VALIDATION_ERROR', `category must be one of: ${[...categories].join(', ')}.`);
      }
      return value;
    },
    starts_at: (value) => validDate(value, 'starts_at'),
    ticket_price: (value) => validPrice(value),
    seats_available: (value) => validInteger(value, 'seats_available', 0)
  };
  const result = {};
  for (const [field, parse] of Object.entries(fields)) {
    if (Object.hasOwn(body, field)) result[field] = parse(body[field]);
    else if (!partial) throw new AppError(400, 'VALIDATION_ERROR', `${field} is required.`);
  }
  if (partial && Object.keys(result).length === 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'At least one event field must be provided.');
  }
  return result;
}

export function validatePositiveInteger(value, field) {
  return validInteger(value, field, 1);
}

export function validateId(value, label = 'ID') {
  if (!/^[1-9]\d*$/.test(value ?? '')) {
    throw new AppError(400, 'VALIDATION_ERROR', `${label} must be a positive integer.`);
  }
  return value;
}

export function validateSearch(query) {
  const result = {};
  for (const field of ['name', 'venue', 'category']) {
    if (query[field] !== undefined) result[field] = requiredText(query[field], field);
  }
  if (result.category && !categories.has(result.category)) {
    throw new AppError(400, 'VALIDATION_ERROR', `category must be one of: ${[...categories].join(', ')}.`);
  }
  for (const field of ['from', 'to']) {
    if (query[field] !== undefined) result[field] = validDate(query[field], field);
  }
  for (const field of ['min_price', 'max_price']) {
    if (query[field] !== undefined) result[field] = validPrice(query[field], field);
  }
  if (result.from && result.to && result.from > result.to) {
    throw new AppError(400, 'VALIDATION_ERROR', 'from must be earlier than or equal to to.');
  }
  if (result.min_price && result.max_price && Number(result.min_price) > Number(result.max_price)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'min_price must be less than or equal to max_price.');
  }
  return result;
}
