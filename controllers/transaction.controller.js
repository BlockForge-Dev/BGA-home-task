const { blockchain, Transaction } = require('../models');
const { addTransaction: addTransactionToBlockchain } = require('../services/blockchain.service');
const { sendSuccess, sendCreated, sendError } = require('../utils/response');
const {
  isValidAddress,
  isValidAmount,
  isValidHex,
  isValidTimestamp,
  sanitizeAddress,
  sanitizeAmount,
  sanitizeSignature,
  sanitizeTimestamp,
} = require('../utils/validator');

const addTransaction = async (req, res, next) => {
  try {
    const { fromAddress, toAddress, amount, timestamp, signature } = req.body;

    if (!isValidAddress(fromAddress) || !isValidAddress(toAddress)) {
      return sendError(res, 'Invalid wallet address format', 400);
    }

    if (!isValidAmount(amount)) {
      return sendError(res, 'Amount must be a positive number', 400);
    }

    if (!isValidTimestamp(timestamp)) {
      return sendError(res, 'Timestamp must be a positive number', 400);
    }

    if (!isValidHex(signature)) {
      return sendError(res, 'Signature must be a hex-encoded value', 400);
    }

    const transaction = new Transaction(
      sanitizeAddress(fromAddress),
      sanitizeAddress(toAddress),
      sanitizeAmount(amount),
      sanitizeTimestamp(timestamp),
      sanitizeSignature(signature)
    );

    await addTransactionToBlockchain(transaction);

    sendCreated(res, {
      message: 'Transaction added to pending pool',
      transaction,
    });
  } catch (err) {
    sendError(res, err.message, 400);
  }
};

const getPendingTransactions = (req, res) => {
  sendSuccess(res, {
    pendingTransactions: blockchain.pendingTransactions,
    count: blockchain.pendingTransactions.length,
  });
};

const getAllTransactions = (req, res) => {
  const transactions = blockchain.getAllTransactions();
  sendSuccess(res, { transactions, count: transactions.length });
};

module.exports = { addTransaction, getPendingTransactions, getAllTransactions };
