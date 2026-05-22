const { generateWallet } = require('../services/wallet.service');
const { sendCreated } = require('../utils/response');

/**
 * Creates a secp256k1 wallet and returns its public/private key pair.
 */
const createWallet = (req, res, next) => {
  try {
    sendCreated(res, generateWallet());
  } catch (err) {
    next(err);
  }
};

module.exports = { createWallet };
