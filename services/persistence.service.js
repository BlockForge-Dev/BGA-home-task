const fs = require('fs/promises');
const path = require('path');

const config = require('../config');
const logger = require('../utils/logger');
const { Blockchain, Block, Transaction } = require('../models/blockchain');

const SAVE_FILE = path.join(__dirname, '..', 'blockchain.json');

/**
 * Persisted blockchain file shape:
 * {
 *   "chain": [Block],
 *   "pendingTransactions": [Transaction],
 *   "difficulty": number,
 *   "miningReward": number,
 *   "metadata": {
 *     "savedAt": string,
 *     "version": 1
 *   }
 * }
 */

/**
 * Serializes and writes the current blockchain state to disk.
 */
const save = async (blockchain) => {
  try {
    const payload = {
      chain: blockchain.chain,
      pendingTransactions: blockchain.pendingTransactions,
      difficulty: blockchain.difficulty,
      miningReward: blockchain.miningReward,
      metadata: {
        savedAt: new Date().toISOString(),
        version: 1,
      },
    };

    await fs.writeFile(SAVE_FILE, JSON.stringify(payload, null, 2), 'utf8');
    logger.info(`Blockchain state saved to ${SAVE_FILE}`);
    return true;
  } catch (err) {
    logger.warn(`Failed to save blockchain state: ${err.message}`);
    return false;
  }
};

/**
 * Rehydrates a Blockchain instance from persisted JSON data.
 */
const deserializeBlockchain = (data) => {
  if (!data || !Array.isArray(data.chain) || data.chain.length === 0) {
    throw new Error('Persisted blockchain is missing a chain');
  }

  const blockchain = new Blockchain(
    data.difficulty || config.blockchain.difficulty,
    data.miningReward || config.blockchain.miningReward
  );

  blockchain.chain = data.chain.map((block) => Block.fromData(block));
  blockchain.pendingTransactions = (data.pendingTransactions || []).map((tx) =>
    Transaction.fromData(tx)
  );

  if (!blockchain.isChainValid()) {
    throw new Error('Persisted blockchain failed chain validation');
  }

  if (!blockchain.pendingTransactions.every((tx) => tx.isValid())) {
    throw new Error('Persisted blockchain has invalid pending transactions');
  }

  return blockchain;
};

/**
 * Reads, deserializes, and validates the saved blockchain state.
 */
const load = async () => {
  try {
    const raw = await fs.readFile(SAVE_FILE, 'utf8');
    const data = JSON.parse(raw);
    const blockchain = deserializeBlockchain(data);
    logger.info(`Blockchain state loaded from ${SAVE_FILE}`);
    return blockchain;
  } catch (err) {
    if (err.code === 'ENOENT') {
      logger.info('No saved blockchain state found; starting fresh');
      return null;
    }

    logger.warn(`Saved blockchain state ignored: ${err.message}`);
    return null;
  }
};

/**
 * Deletes the saved blockchain state file when it exists.
 */
const clear = async () => {
  try {
    await fs.unlink(SAVE_FILE);
    logger.info(`Blockchain state cleared from ${SAVE_FILE}`);
    return true;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return true;
    }

    logger.warn(`Failed to clear blockchain state: ${err.message}`);
    return false;
  }
};

module.exports = {
  save,
  load,
  clear,
  deserializeBlockchain,
  SAVE_FILE,
};
