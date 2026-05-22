/* global BigInt, globalThis */

const FIELD_PRIME = BigInt('0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f');
const CURVE_ORDER = BigInt('0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141');
const HALF_CURVE_ORDER = CURVE_ORDER / 2n;
const GENERATOR = {
  x: BigInt('0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'),
  y: BigInt('0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8'),
};

/**
 * Keeps a bigint inside a positive finite field range.
 */
const mod = (value, modulo = FIELD_PRIME) => {
  const result = value % modulo;
  return result >= 0n ? result : result + modulo;
};

/**
 * Calculates a modular inverse with the extended Euclidean algorithm.
 */
const invert = (value, modulo = FIELD_PRIME) => {
  let low = mod(value, modulo);
  let high = modulo;
  let lowMultiplier = 1n;
  let highMultiplier = 0n;

  while (low > 1n) {
    const ratio = high / low;
    [lowMultiplier, highMultiplier] = [
      highMultiplier - lowMultiplier * ratio,
      lowMultiplier,
    ];
    [low, high] = [high - low * ratio, low];
  }

  return mod(lowMultiplier, modulo);
};

/**
 * Adds two secp256k1 curve points.
 */
const addPoints = (left, right) => {
  if (!left) return right;
  if (!right) return left;

  if (left.x === right.x) {
    if (left.y !== right.y) return null;
    return doublePoint(left);
  }

  const slope = mod((right.y - left.y) * invert(right.x - left.x));
  const x = mod(slope * slope - left.x - right.x);
  const y = mod(slope * (left.x - x) - left.y);

  return { x, y };
};

/**
 * Doubles a secp256k1 curve point.
 */
const doublePoint = (point) => {
  if (!point || point.y === 0n) return null;

  const slope = mod(3n * point.x * point.x * invert(2n * point.y));
  const x = mod(slope * slope - 2n * point.x);
  const y = mod(slope * (point.x - x) - point.y);

  return { x, y };
};

/**
 * Multiplies a curve point by a scalar using double-and-add.
 */
const multiplyPoint = (scalar, point = GENERATOR) => {
  let remaining = mod(scalar, CURVE_ORDER);
  let result = null;
  let addend = point;

  while (remaining > 0n) {
    if (remaining & 1n) {
      result = addPoints(result, addend);
    }

    addend = doublePoint(addend);
    remaining >>= 1n;
  }

  return result;
};

/**
 * Converts a byte array to lowercase hex.
 */
const bytesToHex = (bytes) =>
  Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');

/**
 * Converts even-length hex into a byte array.
 */
const hexToBytes = (hex) => {
  const normalized = normalizeHex(hex, hex.length, 'Hex value');
  if (normalized.length % 2 !== 0) {
    throw new Error('Hex value must have an even length');
  }

  const bytes = new Uint8Array(normalized.length / 2);

  for (let index = 0; index < normalized.length; index += 2) {
    bytes[index / 2] = parseInt(normalized.slice(index, index + 2), 16);
  }

  return bytes;
};

/**
 * Converts a bigint to fixed-width hex.
 */
const bigintToHex = (value, bytes = 32) => value.toString(16).padStart(bytes * 2, '0');

/**
 * Converts hex into a bigint.
 */
const hexToBigint = (hex) => BigInt(`0x${hex}`);

/**
 * Normalizes and validates a fixed-length hex string.
 */
const normalizeHex = (value, length, label) => {
  const normalized = String(value || '').trim().toLowerCase();

  if (!new RegExp(`^[0-9a-f]{${length}}$`).test(normalized)) {
    throw new Error(`${label} must be ${length} hex characters`);
  }

  return normalized;
};

/**
 * Encodes a DER length field.
 */
const encodeDerLength = (length) => {
  if (length < 128) return length.toString(16).padStart(2, '0');

  const lengthHex = length.toString(16).padStart(2, '0');
  const byteLength = lengthHex.length / 2;
  return `${(0x80 + byteLength).toString(16)}${lengthHex}`;
};

/**
 * Encodes a positive bigint as a DER integer.
 */
const encodeDerInteger = (value) => {
  let hex = value.toString(16);
  if (hex.length % 2 === 1) hex = `0${hex}`;
  if (parseInt(hex.slice(0, 2), 16) >= 0x80) hex = `00${hex}`;

  return `02${encodeDerLength(hex.length / 2)}${hex}`;
};

/**
 * Encodes ECDSA r/s values as a DER signature.
 */
const encodeDerSignature = (r, s) => {
  const body = `${encodeDerInteger(r)}${encodeDerInteger(s)}`;
  return `30${encodeDerLength(body.length / 2)}${body}`;
};

/**
 * Generates a cryptographically random secp256k1 scalar.
 */
const randomScalar = () => {
  const cryptoApi = globalThis.crypto;

  if (!cryptoApi?.getRandomValues) {
    throw new Error('Secure browser crypto is not available');
  }

  while (true) {
    const bytes = new Uint8Array(32);
    cryptoApi.getRandomValues(bytes);
    const scalar = hexToBigint(bytesToHex(bytes));

    if (scalar > 0n && scalar < CURVE_ORDER) {
      return scalar;
    }
  }
};

/**
 * Derives an uncompressed secp256k1 public key from a private key hex string.
 */
export const privateKeyToPublicKey = (privateKey) => {
  const normalizedPrivateKey = normalizeHex(privateKey, 64, 'Private key');
  const publicPoint = multiplyPoint(hexToBigint(normalizedPrivateKey));

  if (!publicPoint) {
    throw new Error('Unable to derive public key');
  }

  return `04${bigintToHex(publicPoint.x)}${bigintToHex(publicPoint.y)}`;
};

/**
 * Calculates the same transaction hash used by the backend model.
 */
export const calculateTransactionHash = async (transaction) => {
  const payload = JSON.stringify({
    fromAddress: transaction.fromAddress,
    toAddress: transaction.toAddress,
    amount: Number(transaction.amount),
    timestamp: Number(transaction.timestamp),
  });
  const encoded = new TextEncoder().encode(payload);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);

  return bytesToHex(new Uint8Array(digest));
};

/**
 * Hashes a hex-encoded digest the same way Node's EC verifier hashes input.
 */
const hashHexDigest = async (hashHex) => {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', hexToBytes(hashHex));
  return bytesToHex(new Uint8Array(digest));
};

/**
 * Signs a transaction payload with a secp256k1 private key.
 */
export const signTransaction = async (transaction, privateKey) => {
  const normalizedPrivateKey = normalizeHex(privateKey, 64, 'Private key');
  const expectedPublicKey = privateKeyToPublicKey(normalizedPrivateKey);

  if (expectedPublicKey !== String(transaction.fromAddress || '').trim().toLowerCase()) {
    throw new Error('Private key does not match the selected wallet');
  }

  const hashHex = await calculateTransactionHash(transaction);
  const digest = hexToBigint(await hashHexDigest(hashHex));
  const privateScalar = hexToBigint(normalizedPrivateKey);

  while (true) {
    const nonce = randomScalar();
    const point = multiplyPoint(nonce);
    if (!point) continue;

    const r = mod(point.x, CURVE_ORDER);
    if (r === 0n) continue;

    let s = mod(invert(nonce, CURVE_ORDER) * (digest + r * privateScalar), CURVE_ORDER);
    if (s === 0n) continue;
    if (s > HALF_CURVE_ORDER) s = CURVE_ORDER - s;

    return encodeDerSignature(r, s);
  }
};
