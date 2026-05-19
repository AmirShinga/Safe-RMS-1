import { useState, useEffect, useCallback, useMemo } from 'react';
import Navbar from '../../Components/Navbar';
import { Link } from 'react-router-dom';
import './Dashboard.css';
import api from '../../api/api';
import { useUser } from '../../context/UserContext';
import { useSocket } from '../../context/SocketContext';
import { useCustomAlert } from '../../hooks/useCustomAlert';
import CustomModal from '../../Components/CustomModal';

const StudentDashboard = () => {
  const { currentUser, loading: userLoading } = useUser();
  const socket = useSocket();
  const { modalState, closeModal } = useCustomAlert();

  // State
  const [walletBalance, setWalletBalance] = useState(0);
  const [orders, setOrders] = useState([]);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [monthlyTotals, setMonthlyTotals] = useState({ credit: 0, debit: 0 });
  const [loading, setLoading] = useState({ balance: true, orders: true, tx: true, pending: true });
  const [error, setError] = useState('');
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  // Calculate monthly totals
  const calculateMonthlyTotals = useCallback((txList) => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const monthlyTx = txList.filter(tx => new Date(tx.created_at) >= monthStart);

    const credit = monthlyTx.reduce((sum, tx) => 
      tx.amount > 0 ? sum + Number(tx.amount) : sum, 0
    );
    const debit = Math.abs(monthlyTx.reduce((sum, tx) => 
      tx.amount < 0 ? sum + Number(tx.amount) : sum, 0
    ));

    setMonthlyTotals({ credit, debit });
  }, []);

  // Main data loader
  const loadData = useCallback(async () => {
    if (!currentUser) return;

    setError('');

    try {
      const [balanceRes, ordersRes, txRes, pendingRes] = await Promise.allSettled([
        api.get('/wallet/balance'),
        api.get('/orders/my'),
        api.get('/wallet/transactions'),
        api.get('/orders/pending-over-24h')
      ]);

      // Wallet Balance
      if (balanceRes.status === 'fulfilled') {
        setWalletBalance(balanceRes.value.data?.balance || 0);
        setLoading(prev => ({ ...prev, balance: false }));
      }

      // Orders
      if (ordersRes.status === 'fulfilled') {
        setOrders(ordersRes.value.data?.orders || ordersRes.value.data || []);
        setLoading(prev => ({ ...prev, orders: false }));
      }

      // Transactions
      if (txRes.status === 'fulfilled') {
        const txData = txRes.value.data?.transactions || txRes.value.data || [];
        setTransactions(txData);
        calculateMonthlyTotals(txData);
        setLoading(prev => ({ ...prev, tx: false }));
      }

      // Pending Payments
      if (pendingRes.status === 'fulfilled') {
        setPendingPayments(pendingRes.value.data || []);
        setLoading(prev => ({ ...prev, pending: false }));
      }

      setLastUpdated(new Date());
    } catch (err) {
      console.error('Dashboard load error:', err);
      setError('Failed to load dashboard data. Please try again.');
    }
  }, [currentUser, calculateMonthlyTotals]);

  // Initial load
  useEffect(() => {
    if (!userLoading && currentUser) {
      loadData();
    }
  }, [userLoading, currentUser, loadData]);

  // Real-time Socket Updates
  useEffect(() => {
    if (!socket || !currentUser) return;

    socket.emit('join-user-room', currentUser.id);

    socket.on('wallet-updated', (data) => {
      if (data.userId === currentUser.id) {
        setWalletBalance(data.newBalance);
        setLastUpdated(new Date());
      }
    });

    socket.on('order-updated', (updatedOrder) => {
      if (updatedOrder.user_id === currentUser.id) {
        setOrders(prev => prev.map(o => o.id === updatedOrder.id ? updatedOrder : o));
        
        if (updatedOrder.status === 'paid') {
          setPendingPayments(prev => prev.filter(p => p.id !== updatedOrder.id));
        }
        setLastUpdated(new Date());
      }
    });

    return () => {
      socket.off('wallet-updated');
      socket.off('order-updated');
      socket.emit('leave-user-room', currentUser.id);
    };
  }, [socket, currentUser]);

  const isLoading = Object.values(loading).some(Boolean);

  // Memoized derived data
  const recentTransactions = useMemo(() => transactions.slice(0, 8), [transactions]);
  const recentOrders = useMemo(() => orders.slice(0, 5), [orders]);
  const totalPending = useMemo(() => 
    pendingPayments.reduce((sum, p) => sum + Number(p.total || 0), 0), 
    [pendingPayments]
  );

  if (userLoading || (isLoading && transactions.length === 0 && orders.length === 0)) {
    return (
      <div className="dashboard-wrapper">
        <Navbar />
        <div className="dashboard-container">
          <p className="loading-text">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="dashboard-wrapper">
        <Navbar />
        <div className="dashboard-container">
          <p>Please log in to view your dashboard.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-wrapper">
      <Navbar />
      <div className="dashboard-container">
        <header className="dashboard-header">
          <h1>Welcome back, {currentUser.name.split(' ')[0]}! 👋</h1>
          <p>Manage your meals and payments</p>
          <p className="last-updated">
            Last updated: {lastUpdated.toLocaleTimeString()}
          </p>

          {error && (
            <div className="error-banner">
              <p>{error}</p>
              <button onClick={loadData} className="retry-btn">Retry</button>
            </div>
          )}
        </header>

        <div className="dashboard-grid">
          {/* Wallet Card */}
          <div className="wallet-card">
            <h2>💳 Wallet Balance</h2>
            <div className="balance-amount">₦{walletBalance.toLocaleString()}</div>
            <button onClick={() => setShowTopUpModal(true)} className="orange-btn">
              Top Up Wallet
            </button>
          </div>

          {/* Profile Card */}
          <div className="profile-card">
            <h2>👤 Profile</h2>
            <div className="profile-info">
              <p><strong>Name:</strong> {currentUser.name}</p>
              <p><strong>Matric:</strong> {currentUser.matric || 'Not set'}</p>
              <p><strong>Email:</strong> {currentUser.email || 'Not set'}</p>
              <p className="change-password-link">
                <Link to="/student/change-password">Change Password</Link>
              </p>
            </div>
          </div>

          {/* Transactions Card */}
          <div className="transactions-card">
            <h2>💰 Transactions</h2>
            <p className="monthly-totals">
              This Month: Credit ₦{monthlyTotals.credit.toLocaleString()} | 
              Debit ₦{monthlyTotals.debit.toLocaleString()}
            </p>

            {recentTransactions.length === 0 ? (
              <p className="no-data">No transactions yet</p>
            ) : (
              <div className="transactions-list">
                {recentTransactions.map(tx => (
                  <div key={tx.id} className={`transaction-item ${tx.amount > 0 ? 'topup' : 'payment'}`}>
                    <div className="tx-details">
                      <p className="tx-date">
                        {new Date(tx.created_at).toLocaleDateString('en-GB')} •{' '}
                        {new Date(tx.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      <p className="tx-desc">{tx.description}</p>
                    </div>
                    <span className={`tx-amount ${tx.amount > 0 ? 'positive' : 'negative'}`}>
                      {tx.amount > 0 ? '+' : ''}₦{Math.abs(Number(tx.amount)).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Orders */}
          <div className="orders-card">
            <h2>📋 Recent Orders</h2>
            {recentOrders.length === 0 ? (
              <p className="no-data">No orders yet</p>
            ) : (
              <div className="orders-list">
                {recentOrders.map(order => (
                  <div key={order.id} className="order-item">
                    <div className="order-details">
                      <p className="order-date">
                        {new Date(order.created_at).toLocaleDateString('en-GB')} at{' '}
                        {new Date(order.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      <p className="order-items"><strong>Items:</strong> {order.items || 'N/A'}</p>
                      <p className="order-total">₦{Number(order.total).toLocaleString()}</p>
                      <p className="order-method">
                        {order.payment_method === 'wallet' ? 'Wallet' : 'Bank Transfer'}
                      </p>
                    </div>
                    <span className={`status-badge ${order.status}`}>
                      {order.status === 'pending' ? 'Payment Pending' : 'Paid'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Payments */}
          <div className="pending-payments-card">
            <h2>🔔 Pending Payments (Over 24h)</h2>
            <div className="pending-summary">
              <strong>{pendingPayments.length}</strong> orders pending over 24 hours<br />
              Total: <strong>₦{totalPending.toLocaleString()}</strong>
            </div>

            {pendingPayments.length === 0 ? (
              <p className="no-data">No payments pending over 24 hours. Good job!</p>
            ) : (
              <div className="pending-list">
                {pendingPayments.map(payment => (
                  <div key={payment.id} className="pending-item warning">
                    <div className="pending-details">
                      <p className="pending-date">
                        {new Date(payment.created_at).toLocaleDateString('en-GB')} at{' '}
                        {new Date(payment.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                      <p className="pending-items"><strong>Items:</strong> {payment.items || 'N/A'}</p>
                      <p className="pending-total">₦{Number(payment.total).toLocaleString()}</p>
                      <p className="pending-duration">
                        Pending for <strong>{payment.pending_duration_hours || '24+'} hours</strong>
                      </p>
                    </div>
                    <span className="status-badge pending-badge">Over 24h</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Top-Up Modal */}
        {showTopUpModal && (
          <div className="modal-overlay" onClick={() => setShowTopUpModal(false)}>
            <div className="modal" onClick={e => e.stopPropagation()}>
              <h2>Top Up Your Wallet</h2>
              <p>To add money:</p>
              <div className="bank-details">
                <p><strong>Bank:</strong> Opay</p>
                <p><strong>Account Name:</strong> NEU Restaurant</p>
                <p><strong>Account Number:</strong> 0123456789</p>
              </div>
              <div className="instructions">
                <ol>
                  <li>Transfer any amount</li>
                  <li>Screenshot receipt</li>
                  <li>Show to staff</li>
                  <li>Wallet credited soon</li>
                </ol>
              </div>
              <button onClick={() => setShowTopUpModal(false)} className="orange-btn">
                Got It
              </button>
            </div>
          </div>
        )}
      </div>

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

export default StudentDashboard;