const { blockchain } = require('../models');
const { save } = require('./persistence.service');

/**
 * Adds a signed transaction and persists the blockchain after the write.
 */
const addTransaction = async (transaction) => {
  blockchain.addTransaction(transaction);
  await save(blockchain);
  return transaction;
};

/**
 * Mines pending transactions and persists the blockchain after the write.
 */
const minePendingTransactions = async (miningRewardAddress) => {
  blockchain.minePendingTransactions(miningRewardAddress);
  await save(blockchain);
  return blockchain.getLatestBlock();
};

module.exports = {
  addTransaction,
  minePendingTransactions,
};
