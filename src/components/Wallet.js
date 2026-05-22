import React, { useCallback, useEffect, useState } from 'react';
import './Wallet.css';

import { createWallet, fetchBalance } from '../api/blockchain.api';
import { truncateHash, formatAmount } from '../utils/formatters';

/**
 * Generates an in-memory wallet and displays its confirmed chain balance.
 */
const Wallet = ({ wallet, onWalletChange, balanceVersion }) => {
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const refreshBalance = useCallback(async () => {
    if (!wallet?.publicKey) {
      setBalance(null);
      return;
    }

    try {
      const response = await fetchBalance(wallet.publicKey);
      setBalance(response.balance);
      setMessage('');
    } catch (err) {
      setMessage(err.message || 'Failed to load wallet balance');
    }
  }, [wallet?.publicKey]);

  useEffect(() => {
    refreshBalance();
  }, [refreshBalance, balanceVersion]);

  const handleCreateWallet = async () => {
    setLoading(true);
    setMessage('');

    try {
      const nextWallet = await createWallet();
      onWalletChange({
        publicKey: nextWallet.publicKey,
        privateKey: nextWallet.privateKey,
      });
      setMessage('Wallet generated successfully');
    } catch (err) {
      setMessage(err.message || 'Failed to generate wallet');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="wallet-panel">
      <div className="wallet-header">
        <h2 className="panel-title">Wallet</h2>
        <button type="button" className="wallet-button" onClick={handleCreateWallet} disabled={loading}>
          {loading ? 'Generating...' : 'Generate'}
        </button>
      </div>

      {wallet?.publicKey ? (
        <div className="wallet-details">
          <div className="wallet-balance">
            <span>Balance</span>
            <strong>{formatAmount(balance ?? 0)}</strong>
          </div>

          <label htmlFor="walletAddress">Address</label>
          <textarea
            id="walletAddress"
            value={wallet.publicKey}
            readOnly
            rows={4}
            aria-label={`Wallet address ${truncateHash(wallet.publicKey, 10)}`}
          />
        </div>
      ) : (
        <div className="wallet-empty">Generate a wallet to sign transactions.</div>
      )}

      {message && (
        <div className={`wallet-message ${message.includes('success') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}
    </div>
  );
};

export default Wallet;
