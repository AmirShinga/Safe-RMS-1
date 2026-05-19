import { useState } from 'react';
import Navbar from '../../components/Navbar';
import './CreditWallet.css';
import api from '../../api/api';
import { useCustomAlert } from '../../hooks/useCustomAlert'; // Import the hook
import CustomModal from '../../components/CustomModal';      // Import the modal

const CreditWallet = () => {
  const { showAlert, showConfirm, closeModal, modalState } = useCustomAlert();

  const [activeTab, setActiveTab] = useState('credit'); // 'credit' or 'withdraw'

  // Credit form states
  const [creditMatric, setCreditMatric] = useState('');
  const [creditAmount, setCreditAmount] = useState('');
  const [creditLoading, setCreditLoading] = useState(false);

  // Withdraw form states
  const [withdrawMatric, setWithdrawMatric] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawLoading, setWithdrawLoading] = useState(false);

  const handleCredit = async (e) => {
    e.preventDefault();

    if (!creditMatric.trim() || !creditAmount || Number(creditAmount) <= 0) {
      showAlert('Please enter valid matric number and amount greater than 0', 'Invalid Input');
      return;
    }

    showConfirm(
      `Are you sure you want to credit ₦${creditAmount} to student ${creditMatric.trim()}?`,
      async () => {
        setCreditLoading(true);

        try {
          await api.post('/wallet/credit', { 
            matric: creditMatric.trim(), 
            amount: Number(creditAmount) 
          });

          showAlert(
            `₦${creditAmount} credited successfully to ${creditMatric.trim()}!`,
            'Success'
          );

          setCreditMatric('');
          setCreditAmount('');
        } catch (err) {
          showAlert(
            err.response?.data?.message || 'Failed to credit wallet',
            'Error'
          );
        } finally {
          setCreditLoading(false);
        }
      },
      'Confirm Credit',
      'Yes, Credit',
      'No, Cancel'
    );
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();

    if (!withdrawMatric.trim() || !withdrawAmount || Number(withdrawAmount) <= 0) {
      showAlert('Please enter valid matric number and amount greater than 0', 'Invalid Input');
      return;
    }

    showConfirm(
      `Are you sure you want to withdraw ₦${withdrawAmount} from ${withdrawMatric.trim()}'s wallet?`,
      async () => {
        setWithdrawLoading(true);

        try {
          await api.post('/wallet/withdraw', { 
            matric: withdrawMatric.trim(), 
            amount: Number(withdrawAmount) 
          });

          showAlert(
            `₦${withdrawAmount} withdrawn successfully from ${withdrawMatric.trim()}!`,
            'Success'
          );

          setWithdrawMatric('');
          setWithdrawAmount('');
        } catch (err) {
          showAlert(
            err.response?.data?.message || 'Failed to withdraw funds',
            'Error'
          );
        } finally {
          setWithdrawLoading(false);
        }
      },
      'Confirm Withdrawal',
      'Yes, Withdraw',
      'No, Cancel'
    );
  };

  return (
    <div className="wallet-management-wrapper">
      <Navbar />
      <div className="wallet-management-container">
        <h1>Manage Student Wallet</h1>
        <p>Credit or withdraw funds after verification</p>

        {/* Tab Buttons */}
        <div className="tab-buttons">
          <button
            className={`tab-btn credit-tab ${activeTab === 'credit' ? 'active' : ''}`}
            onClick={() => setActiveTab('credit')}
          >
            Credit Wallet
          </button>
          <button
            className={`tab-btn withdraw-tab ${activeTab === 'withdraw' ? 'active' : ''}`}
            onClick={() => setActiveTab('withdraw')}
          >
            Withdraw Funds
          </button>
        </div>

        {/* Credit Form */}
        {activeTab === 'credit' && (
          <div className="form-section credit-section">
            <h2>Credit Student Wallet</h2>
            <form onSubmit={handleCredit}>
              <div className="input-group">
                <label>Student Matric Number</label>
                <input
                  type="text"
                  value={creditMatric}
                  onChange={(e) => setCreditMatric(e.target.value)}
                  placeholder="e.g., NEU/22/23/SEN/00058"
                  required
                  disabled={creditLoading}
                />
              </div>

              <div className="input-group">
                <label>Amount to Credit (₦)</label>
                <input
                  type="number"
                  value={creditAmount}
                  onChange={(e) => setCreditAmount(e.target.value)}
                  min="1"
                  required
                  disabled={creditLoading}
                />
              </div>

              <button 
                type="submit" 
                className="orange-btn" 
                disabled={creditLoading}
              >
                {creditLoading ? 'Crediting...' : 'Credit Wallet'}
              </button>
            </form>
          </div>
        )}

        {/* Withdraw Form */}
        {activeTab === 'withdraw' && (
          <div className="form-section withdraw-section">
            <h2>Withdraw from Student Wallet</h2>
            <form onSubmit={handleWithdraw}>
              <div className="input-group">
                <label>Student Matric Number</label>
                <input
                  type="text"
                  value={withdrawMatric}
                  onChange={(e) => setWithdrawMatric(e.target.value)}
                  placeholder="e.g., NEU/22/23/SEN/00058"
                  required
                  disabled={withdrawLoading}
                />
              </div>

              <div className="input-group">
                <label>Amount to Withdraw (₦)</label>
                <input
                  type="number"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  min="1"
                  required
                  disabled={withdrawLoading}
                />
              </div>

              <button 
                type="submit" 
                className="red-btn" 
                disabled={withdrawLoading}
              >
                {withdrawLoading ? 'Withdrawing...' : 'Withdraw Funds'}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Global Custom Modal */}
      <CustomModal
        isOpen={modalState.isOpen}
        onClose={closeModal}
        title={modalState.title}
        message={modalState.message}
        type={modalState.type}
        confirmText={modalState.confirmText}
        cancelText={modalState.cancelText}
        onConfirm={modalState.onConfirm}
      />
    </div>
  );
};

export default CreditWallet;