const config = require('../config');
const logger = require('../utils/logger');
const { Blockchain, Block, Transaction } = require('./blockchain');
const { generateWallet } = require('../services/wallet.service');
const { load, save } = require('../services/persistence.service');

const blockchain = new Blockchain(
  config.blockchain.difficulty,
  config.blockchain.miningReward
);

/**
 * Copies a restored blockchain into the exported singleton reference.
 */
const applyBlockchainState = (restoredBlockchain) => {
  blockchain.chain = restoredBlockchain.chain;
  blockchain.pendingTransactions = restoredBlockchain.pendingTransactions;
  blockchain.difficulty = restoredBlockchain.difficulty;
  blockchain.miningReward = restoredBlockchain.miningReward;
};

/**
 * Lazily creates demo wallets for configured demo address labels.
 */
const createDemoWalletRegistry = () => {
  const wallets = new Map();

  return (label) => {
    if (!wallets.has(label)) {
      wallets.set(label, generateWallet());
    }

    return wallets.get(label);
  };
};

/**
 * Seeds signed demo transactions without using plain-string sender addresses.
 */
const seedDemoData = () => {
  if (!config.demoData.enabled) {
    return false;
  }

  const getDemoWallet = createDemoWalletRegistry();

  for (const { from, to, amount } of config.demoData.transactions) {
    const sender = getDemoWallet(from);
    const recipient = getDemoWallet(to);
    const transaction = new Transaction(sender.publicKey, recipient.publicKey, amount);
    transaction.signTransaction(sender.privateKey);
    blockchain.addTransaction(transaction);
  }

  if (blockchain.pendingTransactions.length > 0) {
    const minerWallet = generateWallet();
    blockchain.minePendingTransactions(minerWallet.publicKey);
    logger.info('Seeded demo blockchain data');
    return true;
  }

  return false;
};

/**
 * Restores persisted blockchain state before the API starts accepting requests.
 */
const initializeBlockchain = async () => {
  const restoredBlockchain = await load();

  if (restoredBlockchain) {
    applyBlockchainState(restoredBlockchain);
    return;
  }

  if (seedDemoData()) {
    await save(blockchain);
  }
};

const ready = initializeBlockchain();

module.exports = {
  blockchain,
  Blockchain,
  Block,
  Transaction,
  ready,
};
