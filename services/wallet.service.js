const crypto = require('crypto');

const CURVE = 'secp256k1';
const PUBLIC_KEY_PREFIX = '04';
const PRIVATE_KEY_HEX_LENGTH = 64;
const PUBLIC_KEY_HEX_LENGTH = 130;

/**
 * Converts a base64url-encoded unsigned integer from JWK format to fixed-width
 * hex so keys keep any leading zero bytes.
 */
const base64UrlToFixedHex = (value, byteLength = 32) => {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64').toString('hex').padStart(byteLength * 2, '0');
};

/**
 * Converts hex into JWK's base64url unsigned integer representation.
 */
const hexToBase64Url = (hex) =>
  Buffer.from(hex, 'hex')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');

/**
 * Returns true when a value is a 32-byte hex private key candidate.
 */
const isPrivateKeyHex = (privateKey) =>
  typeof privateKey === 'string' &&
  new RegExp(`^[0-9a-fA-F]{${PRIVATE_KEY_HEX_LENGTH}}$`).test(privateKey.trim());

/**
 * Returns true when a value is an uncompressed secp256k1 public key in hex.
 */
const isPublicKeyHex = (publicKey) =>
  typeof publicKey === 'string' &&
  new RegExp(`^${PUBLIC_KEY_PREFIX}[0-9a-fA-F]{128}$`).test(publicKey.trim());

/**
 * Converts an EC public JWK into the address format used by this app.
 */
const publicKeyFromJwk = (jwk) =>
  `${PUBLIC_KEY_PREFIX}${base64UrlToFixedHex(jwk.x)}${base64UrlToFixedHex(jwk.y)}`.toLowerCase();

/**
 * Converts an EC private JWK into the private key format used by this app.
 */
const privateKeyFromJwk = (jwk) => base64UrlToFixedHex(jwk.d).toLowerCase();

/**
 * Splits an uncompressed public key into x/y coordinate hex strings.
 */
const splitPublicKey = (publicKey) => {
  if (!isPublicKeyHex(publicKey)) {
    throw new Error('Invalid secp256k1 public key');
  }

  const normalized = publicKey.trim().toLowerCase();
  return {
    x: normalized.slice(2, 66),
    y: normalized.slice(66),
  };
};

/**
 * Generates a secp256k1 wallet using Node's built-in crypto module.
 */
const generateWallet = () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: CURVE,
  });

  return {
    publicKey: publicKeyFromJwk(publicKey.export({ format: 'jwk' })),
    privateKey: privateKeyFromJwk(privateKey.export({ format: 'jwk' })),
  };
};

/**
 * Derives the uncompressed public key hex for a secp256k1 private key.
 */
const derivePublicKeyFromPrivateKey = (privateKey) => {
  if (!isPrivateKeyHex(privateKey)) {
    throw new Error('Invalid secp256k1 private key');
  }

  const ecdh = crypto.createECDH(CURVE);
  ecdh.setPrivateKey(Buffer.from(privateKey.trim(), 'hex'));
  return ecdh.getPublicKey('hex', 'uncompressed').toLowerCase();
};

/**
 * Builds a Node public KeyObject from the app's uncompressed public key hex.
 */
const createPublicKeyObject = (publicKey) => {
  const { x, y } = splitPublicKey(publicKey);

  return crypto.createPublicKey({
    key: {
      kty: 'EC',
      crv: CURVE,
      x: hexToBase64Url(x),
      y: hexToBase64Url(y),
    },
    format: 'jwk',
  });
};

/**
 * Builds a Node private KeyObject from the app's private key hex.
 */
const createPrivateKeyObject = (privateKey) => {
  const publicKey = derivePublicKeyFromPrivateKey(privateKey);
  const { x, y } = splitPublicKey(publicKey);

  return crypto.createPrivateKey({
    key: {
      kty: 'EC',
      crv: CURVE,
      x: hexToBase64Url(x),
      y: hexToBase64Url(y),
      d: hexToBase64Url(privateKey.trim().toLowerCase()),
    },
    format: 'jwk',
  });
};

/**
 * Signs a SHA-256 transaction hash with a secp256k1 private key.
 */
const signHash = (privateKey, hashHex) => {
  const keyObject = createPrivateKeyObject(privateKey);
  return crypto.sign(null, Buffer.from(hashHex, 'hex'), keyObject).toString('hex');
};

/**
 * Verifies a DER-encoded secp256k1 signature for a SHA-256 transaction hash.
 */
const verifySignature = (publicKey, hashHex, signature) => {
  if (!isPublicKeyHex(publicKey) || typeof signature !== 'string' || signature.trim() === '') {
    return false;
  }

  try {
    const keyObject = createPublicKeyObject(publicKey);
    return crypto.verify(
      null,
      Buffer.from(hashHex, 'hex'),
      keyObject,
      Buffer.from(signature.trim(), 'hex')
    );
  } catch {
    return false;
  }
};

module.exports = {
  generateWallet,
  derivePublicKeyFromPrivateKey,
  isPublicKeyHex,
  isPrivateKeyHex,
  signHash,
  verifySignature,
};
