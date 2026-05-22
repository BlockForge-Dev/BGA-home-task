const isNonEmptyString = (value) =>
  typeof value === 'string' && value.trim().length > 0;

const isValidAddress = (address) => isNonEmptyString(address);

const isValidAmount = (amount) => {
  const parsed = parseFloat(amount);
  return !isNaN(parsed) && isFinite(parsed) && parsed > 0;
};

/**
 * Returns true when a value can safely be used as a transaction timestamp.
 */
const isValidTimestamp = (timestamp) => {
  const parsed = Number(timestamp);
  return Number.isFinite(parsed) && parsed > 0;
};

/**
 * Returns true when a value is non-empty even-length hex.
 */
const isValidHex = (value) =>
  typeof value === 'string' &&
  value.trim().length % 2 === 0 &&
  /^[0-9a-fA-F]+$/.test(value.trim());

const sanitizeAddress = (address) => String(address).trim();

const sanitizeAmount = (amount) => parseFloat(amount);

/**
 * Converts a timestamp-like value to a number.
 */
const sanitizeTimestamp = (timestamp) => Number(timestamp);

/**
 * Normalizes a hex signature string.
 */
const sanitizeSignature = (signature) => String(signature).trim().toLowerCase();

module.exports = {
  isNonEmptyString,
  isValidAddress,
  isValidAmount,
  isValidTimestamp,
  isValidHex,
  sanitizeAddress,
  sanitizeAmount,
  sanitizeTimestamp,
  sanitizeSignature,
};
