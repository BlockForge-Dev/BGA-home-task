import React, { useState } from 'react';
import './TransactionForm.css';
import { addTransaction } from '../api/blockchain.api';
import { signTransaction } from '../utils/crypto';
import { truncateHash } from '../utils/formatters';

const TransactionForm = ({ wallet, onTransactionAdded }) => {
  const [formData, setFormData] = useState({
    toAddress: '',
    amount: '',
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      if (!wallet?.publicKey || !wallet?.privateKey) {
        throw new Error('Generate a wallet before creating a transaction');
      }

      const transaction = {
        fromAddress: wallet.publicKey,
        toAddress: formData.toAddress.trim(),
        amount: Number(formData.amount),
        timestamp: Date.now(),
      };
      const signature = await signTransaction(transaction, wallet.privateKey);

      await addTransaction({ ...transaction, signature });
      setMessage('Transaction added successfully!');
      setFormData({ toAddress: '', amount: '' });
      await onTransactionAdded();
    } catch (err) {
      setMessage(err.message || 'Failed to add transaction');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="transaction-form">
      <h2 className="panel-title">Create Transaction</h2>
      
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="fromAddress">From Address</label>
          <input
            type="text"
            id="fromAddress"
            name="fromAddress"
            value={wallet?.publicKey ? truncateHash(wallet.publicKey, 12) : ''}
            placeholder="Generate a wallet first"
            readOnly
          />
        </div>
        
        <div className="form-group">
          <label htmlFor="toAddress">To Address</label>
          <input
            type="text"
            id="toAddress"
            name="toAddress"
            value={formData.toAddress}
            onChange={handleChange}
            placeholder="Recipient public key"
            required
          />
        </div>
        
        <div className="form-group">
          <label htmlFor="amount">Amount</label>
          <input
            type="number"
            id="amount"
            name="amount"
            value={formData.amount}
            onChange={handleChange}
            placeholder="e.g., 100"
            step="0.01"
            min="0"
            required
          />
        </div>
        
        {message && (
          <div className={`form-message ${message.includes('success') ? 'success' : 'error'}`}>
            {message}
          </div>
        )}
        
        <button type="submit" className="submit-button" disabled={loading || !wallet?.publicKey}>
          {loading ? 'Signing...' : 'Sign and Add Transaction'}
        </button>
      </form>
    </div>
  );
};

export default TransactionForm;
