import { useState, useEffect, useCallback } from 'react';
import Navbar from '../../components/Navbar';
import { Link, useNavigate } from 'react-router-dom';
import './Cart.css';
import api from '../../api/api';
import { useUser } from '../../context/UserContext';
import CustomModal from '../../components/CustomModal';

const Cart = () => {
  const { currentUser } = useUser();
  const navigate = useNavigate();
  const [cart, setCart] = useState([]);
  const [location, setLocation] = useState('restaurant');
  const [walletBalance, setWalletBalance] = useState(0);
  const [businessOpen, setBusinessOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null); // ← added error state

  // Modal state
  const [modal, setModal] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'alert',
    onConfirm: null,
  });

  const showModal = (options) => {
    setModal({ isOpen: true, ...options });
  };

  const closeModal = () => {
    setModal(prev => ({ ...prev, isOpen: false }));
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const statusRes = await api.get('/settings/business-status');
      setBusinessOpen(statusRes.data.business_open ?? true);

      const walletRes = await api.get('/wallet/balance');
      setWalletBalance(walletRes.data.balance || 0);

      const saved = localStorage.getItem('cart');
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            setCart(parsed);
          } else {
            localStorage.removeItem('cart');
          }
        } catch (parseErr) {
          console.error('Invalid cart JSON:', parseErr);
          localStorage.removeItem('cart');
        }
      }
    } catch (err) {
      console.error('Cart loading error:', err);
      const errMsg = err.response?.data?.message || err.message || 'Failed to load cart data';
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Save cart changes
  useEffect(() => {
    if (!loading) {
      localStorage.setItem('cart', JSON.stringify(cart));
      window.dispatchEvent(new Event('cartUpdated'));
    }
  }, [cart, loading]);

  const updateQuantity = (id, delta) => {
    setCart(prev =>
      prev.map(item =>
        item.id === id
          ? { ...item, quantity: Math.max(1, (item.quantity || 1) + delta) }
          : item
      )
    );
  };

  const removeItem = (id) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const clearCart = () => {
    setCart([]);
    localStorage.removeItem('cart');
    window.dispatchEvent(new Event('cartUpdated'));
  };

  const deliveryFee = location === 'hostel' ? 300 : 0;
  const subtotal = cart.reduce((sum, item) => sum + item.price * (item.quantity || 1), 0);
  const total = subtotal + deliveryFee;

  const placeOrder = async (method) => {
    if (cart.length === 0) {
      showModal({ type: 'alert', title: 'Empty Cart', message: 'Your cart is empty' });
      return;
    }

    if (!businessOpen) {
      showModal({
        type: 'alert',
        title: 'Cafeteria Closed',
        message: 'The cafeteria is currently closed. You cannot place orders at this time.'
      });
      return;
    }

    if (method === 'wallet' && total > walletBalance) {
      showModal({ type: 'alert', title: 'Insufficient Balance', message: 'Not enough funds in your wallet.' });
      return;
    }

    showModal({
      type: 'confirm',
      title: 'Confirm Order',
      message: 'Orders placed cannot be canceled.\nAre you sure you want to proceed?',
      confirmText: 'Yes, Place Order',
      cancelText: 'No, Cancel',
      onConfirm: async () => {
        try {
          const items = cart.map(item => ({
            dish_id: Number(item.id),
            quantity: Number(item.quantity) || 1,
            price_at_time: Number(item.price)
          }));

          await api.post('/orders', { items, location, payment_method: method, total });

          showModal({ type: 'alert', title: 'Success', message: 'Order placed successfully!' });

          if (method === 'wallet') {
            const res = await api.get('/wallet/balance');
            setWalletBalance(res.data.balance || 0);
          }

          clearCart();
          navigate('/student/dashboard');
        } catch (err) {
          showModal({
            type: 'alert',
            title: 'Order Failed',
            message: err.response?.data?.message || 'Failed to place order. Please try again.'
          });
        }
      }
    });
  };

  const getImageUrl = (imageUrl) => {
    if (!imageUrl) return 'https://via.placeholder.com/200x150?text=No+Image';
    const base = window.location.hostname === 'localhost' ? 'http://localhost:5000' : `http://${window.location.hostname}:5000`;
    return `${base}${imageUrl}`;
  };

  // ────────────────────────────────────────────────
  // RENDERING LOGIC
  // ────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="cart-wrapper">
        <Navbar />
        <div className="cart-container">
          <div className="loading-spinner">Loading your cart...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-wrapper">
      <Navbar />

      <div className="cart-container">
        {error ? (
          <div className="error-section">
            <h2>Oops! Something went wrong</h2>
            <p>{error}</p>
              <button
                onClick={() => {
                  setError(null);
                  setLoading(true);
                  loadData();
                }}
                className="retry-btn"
              >
                Try Again
              </button>
          </div>
        ) : cart.length === 0 ? (
          <div className="cart-empty">
            <h2>Your cart is empty 🛒</h2>
            <p>Add delicious meals from the menu</p>
            <Link to="/menu" className="orange-btn">
              Browse Menu
            </Link>
          </div>
        ) : (
          <>
            <h1>Your Cart ({cart.length} {cart.length === 1 ? 'item' : 'items'})</h1>

            {!businessOpen && (
              <div className="business-closed-warning">
                <h3>⚠️ Cafeteria is Currently Closed</h3>
                <p>You can still view your cart, but you cannot place orders until the cafeteria reopens.</p>
              </div>
            )}

            <div className="cart-items">
              {cart.map(item => (
                <div key={item.id} className="cart-item">
                  <div className="item-image">
                    <img
                      src={getImageUrl(item.image_url)}
                      alt={item.name}
                      onError={e => e.target.src = 'https://via.placeholder.com/200x150?text=No+Image'}
                    />
                  </div>

                  <div className="item-details">
                    <h3>{item.name}</h3>
                    <p className="price">₦{Number(item.price).toLocaleString()} each</p>

                    <div className="quantity-controls">
                      <button onClick={() => updateQuantity(item.id, -1)} disabled={(item.quantity || 1) <= 1}>
                        −
                      </button>
                      <span>{item.quantity || 1}</span>
                      <button onClick={() => updateQuantity(item.id, 1)}>+</button>
                    </div>
                  </div>

                  <div className="item-total">
                    <p className="total-price">
                      ₦{((item.price || 0) * (item.quantity || 1)).toLocaleString()}
                    </p>
                    <button onClick={() => removeItem(item.id)} className="remove-btn">
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="checkout-section">
              <div className="location-selector">
                <label>Delivery Location:</label>
                <select value={location} onChange={e => setLocation(e.target.value)}>
                  <option value="restaurant">Restaurant (Free)</option>
                  <option value="hostel">Hostel (+₦300)</option>
                </select>
              </div>

              <div className="summary">
                <div className="summary-row">
                  <span>Subtotal</span>
                  <span>₦{subtotal.toLocaleString()}</span>
                </div>
                <div className="summary-row">
                  <span>Delivery Fee</span>
                  <span>₦{deliveryFee.toLocaleString()}</span>
                </div>
                <div className="summary-total">
                  <strong>Total</strong>
                  <strong>₦{total.toLocaleString()}</strong>
                </div>
              </div>

              <div className="wallet-info">
                <p>💳 Wallet Balance: ₦{walletBalance.toLocaleString()}</p>
                {total > walletBalance && (
                  <p className="insufficient">Insufficient balance for wallet payment</p>
                )}
              </div>

              <div className="payment-options">
                <button
                  onClick={() => placeOrder('wallet')}
                  className="orange-btn full-width"
                  disabled={total > walletBalance || !businessOpen || cart.length === 0}
                >
                  Pay with Wallet
                </button>
                <button
                  onClick={() => placeOrder('bank_transfer')}
                  className="bank-btn full-width"
                  disabled={!businessOpen || cart.length === 0}
                >
                  Pay via Bank Transfer
                </button>
              </div>
            </div>
          </>
        )}

        {/* Global Custom Modal */}
        <CustomModal
          isOpen={modal.isOpen}
          onClose={closeModal}
          title={modal.title}
          message={modal.message}
          type={modal.type}
          confirmText={modal.confirmText}
          cancelText={modal.cancelText}
          onConfirm={modal.onConfirm}
        />
      </div>
    </div>
  );
};

export default Cart;