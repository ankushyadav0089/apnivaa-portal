export class ValidationError extends Error {
  constructor(message, fields = {}, statusCode = 400) {
    super(message);
    this.name = 'ValidationError';
    this.fields = fields;
    this.statusCode = statusCode;
    this.operational = true;
  }
}

export function singleValue(value) {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function textValue(value) {
  const single = singleValue(value);
  if (single === undefined || single === null) return '';
  return String(single);
}
