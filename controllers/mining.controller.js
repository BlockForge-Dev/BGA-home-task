const { blockchain } = require('../models');
const { minePendingTransactions } = require('../services/blockchain.service');
const config = require('../config');
const { sendSuccess, sendError } = require('../utils/response');
const { isValidAddress, sanitizeAddress } = require('../utils/validator');
const logger = require('../utils/logger');

const mineBlock = async (req, res, next) => {
  try {
    const miningRewardAddress = sanitizeAddress(
      req.body.miningRewardAddress || config.blockchain.initialMinerAddress
    );

    if (!isValidAddress(miningRewardAddress)) {
      return sendError(res, 'Mining reward address is required', 400);
    }

    logger.info(`Mining block for reward address: ${miningRewardAddress}`);
    await minePendingTransactions(miningRewardAddress);
    logger.info(`Block mined successfully: ${blockchain.getLatestBlock().hash}`);

    sendSuccess(res, {
      message: 'Block mined successfully',
      latestBlock: blockchain.getLatestBlock(),
      chainLength: blockchain.chain.length,
    });
  } catch (err) {
    sendError(res, err.message, 400);
  }
};

module.exports = { mineBlock };
