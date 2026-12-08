const mongoose = require('mongoose');
const { AppError } = require('./AppError');
const str = (v, { name, required = false, max = 5000, min = 0 } = {}) => {
  if (v === undefined || v === null || v === '') {
    if (required) throw new AppError(400, `${name} is required`);
    return undefined;
  }
  if (typeof v !== 'string') throw new AppError(400, `${name} must be text`);
  const t = v.trim();
  if (required && !t) throw new AppError(400, `${name} is required`);
  if (t.length < min) throw new AppError(400, `${name} must be at least ${min} characters`);
  if (t.length > max) throw new AppError(400, `${name} is too long (max ${max})`);
  return t;
};
const oneOf = (v, list, name, required = false) => {
  if (v === undefined || v === null || v === '') { if (required) throw new AppError(400, `${name} is required`); return undefined; }
  if (!list.includes(v)) throw new AppError(400, `Invalid ${name}`);
  return v;
};
const date = (v, name) => {
  if (v === undefined || v === '') return undefined;
  if (v === null) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw new AppError(400, `Invalid ${name}`);
  return d;
};
const objectId = (v, name, required = false) => {
  if (!v) { if (required) throw new AppError(400, `${name} is required`); return undefined; }
  if (!mongoose.isValidObjectId(v)) throw new AppError(400, `Invalid ${name}`);
  return v;
};
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
module.exports = { str, oneOf, date, objectId, escapeRegex };
