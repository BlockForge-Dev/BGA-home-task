const crypto = require('crypto');
const {
  derivePublicKeyFromPrivateKey,
  isPublicKeyHex,
  signHash,
  verifySignature,
} = require('../services/wallet.service');

class Block {
  constructor(timestamp, transactions, previousHash = '') {
    this.timestamp = timestamp;
    this.transactions = transactions;
    this.previousHash = previousHash;
    this.nonce = 0;
    this.hash = this.calculateHash();
  }

  calculateHash() {
    return crypto
      .createHash('sha256')
      .update(
        this.previousHash +
          this.timestamp +
          JSON.stringify(this.transactions) +
          this.nonce
      )
      .digest('hex');
  }

  mineBlock(difficulty) {
    const target = Array(difficulty + 1).join('0');

    while (this.hash.substring(0, difficulty) !== target) {
      this.nonce++;
      this.hash = this.calculateHash();
    }
  }

  hasValidTransactions() {
    for (const tx of this.transactions) {
      if (!tx.isValid()) {
        return false;
      }
    }
    return true;
  }

  /**
   * Rehydrates a persisted block and restores nested Transaction instances.
   */
  static fromData(data) {
    const block = new Block(
      data.timestamp,
      (data.transactions || []).map((tx) => Transaction.fromData(tx)),
      data.previousHash
    );

    block.nonce = data.nonce;
    block.hash = data.hash;
    return block;
  }
}

class Transaction {
  constructor(fromAddress, toAddress, amount, timestamp = Date.now(), signature = '') {
    this.fromAddress = fromAddress;
    this.toAddress = toAddress;
    this.amount = Number(amount);
    this.timestamp = Number(timestamp);
    this.signature = signature;
  }

  /**
   * Returns the canonical transaction payload that is signed and verified.
   */
  getSigningPayload() {
    return JSON.stringify({
      fromAddress: this.fromAddress,
      toAddress: this.toAddress,
      amount: this.amount,
      timestamp: this.timestamp,
    });
  }

  /**
   * Calculates the SHA-256 hash of the canonical transaction payload.
   */
  calculateHash() {
    return crypto
      .createHash('sha256')
      .update(this.getSigningPayload())
      .digest('hex');
  }

  /**
   * Signs this transaction with a secp256k1 private key owned by fromAddress.
   */
  signTransaction(signingKey) {
    const publicKey = derivePublicKeyFromPrivateKey(signingKey);

    if (publicKey !== String(this.fromAddress).toLowerCase()) {
      throw new Error('You cannot sign transactions for other wallets!');
    }

    this.signature = signHash(signingKey, this.calculateHash());
  }

  /**
   * Verifies transaction shape, amount, signature presence, and sender ownership.
   */
  isValid() {
    if (!this.toAddress || !Number.isFinite(this.amount) || this.amount <= 0) {
      return false;
    }

    if (this.fromAddress === null) {
      return true;
    }

    if (!isPublicKeyHex(this.fromAddress)) {
      return false;
    }

    if (!this.signature || this.signature.length === 0) {
      return false;
    }

    return verifySignature(this.fromAddress, this.calculateHash(), this.signature);
  }

  /**
   * Rehydrates a persisted transaction as a Transaction class instance.
   */
  static fromData(data) {
    return new Transaction(
      data.fromAddress,
      data.toAddress,
      data.amount,
      data.timestamp,
      data.signature || ''
    );
  }
}

class Blockchain {
  constructor(difficulty, miningReward) {
    this.chain = [this.createGenesisBlock()];
    this.difficulty = difficulty || 2;
    this.pendingTransactions = [];
    this.miningReward = miningReward || 100;
  }

  createGenesisBlock() {
    return new Block(Date.now(), [], '0');
  }

  getLatestBlock() {
    return this.chain[this.chain.length - 1];
  }

  minePendingTransactions(miningRewardAddress) {
    const rewardTx = new Transaction(null, miningRewardAddress, this.miningReward);
    this.pendingTransactions.push(rewardTx);

    const block = new Block(
      Date.now(),
      this.pendingTransactions,
      this.getLatestBlock().hash
    );
    block.mineBlock(this.difficulty);

    this.chain.push(block);
    this.pendingTransactions = [];
  }

  addTransaction(transaction) {
    if (!transaction.fromAddress || !transaction.toAddress) {
      throw new Error('Transaction must include from and to address');
    }

    if (!Number.isFinite(transaction.amount) || transaction.amount <= 0) {
      throw new Error('Transaction amount must be a positive number');
    }

    if (!transaction.signature) {
      throw new Error('Transaction must be signed before it can be added');
    }

    if (!transaction.isValid()) {
      throw new Error('Cannot add invalid transaction to chain');
    }

    this.pendingTransactions.push(transaction);
  }

  getBalanceOfAddress(address) {
    let balance = 0;

    for (const block of this.chain) {
      for (const trans of block.transactions) {
        if (trans.fromAddress === address) balance -= trans.amount;
        if (trans.toAddress === address) balance += trans.amount;
      }
    }

    return balance;
  }

  isChainValid() {
    for (let i = 1; i < this.chain.length; i++) {
      const current = this.chain[i];
      const previous = this.chain[i - 1];

      if (!current.hasValidTransactions()) return false;
      if (current.hash !== current.calculateHash()) return false;
      if (current.previousHash !== previous.hash) return false;
    }

    return true;
  }

  getAllTransactions() {
    return this.chain.flatMap((block) => block.transactions);
  }
}

module.exports = { Blockchain, Block, Transaction };
