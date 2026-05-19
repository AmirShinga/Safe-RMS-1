import { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import { Link } from 'react-router-dom';
import './Menu.css';
import api from '../../api/api';
import { useUser } from '../../context/UserContext';
import { useSocket } from '../../context/SocketContext';
import { useCustomAlert } from '../../hooks/useCustomAlert'; // ← import hook
import CustomModal from '../../components/CustomModal';     // ← import modal

const Menu = () => {
  const { currentUser } = useUser();
  const socket = useSocket();
  const { modalState, showAlert, showConfirm, closeModal } = useCustomAlert(); // ← hook

  const [dishes, setDishes] = useState([]);
  const [filteredDishes, setFilteredDishes] = useState([]);
  const [activeCategory, setActiveCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cart, setCart] = useState([]);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [businessOpen, setBusinessOpen] = useState(true);

  // Category options with icons
  const categories = [
    { value: 'all', label: 'All', icon: '🍽️' },
    { value: 'munchies', label: 'Munchies', icon: '🥐' },
    { value: 'drinks', label: 'Drinks', icon: '🥤' },
    { value: 'meals', label: 'Meals', icon: '🍲' },
    { value: 'extras', label: 'Extras', icon: '🍟' },
  ];

  useEffect(() => {
    loadDishes(activeCategory);
    loadBusinessStatus();

    // Load saved cart
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      try {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed)) setCart(parsed);
      } catch (e) {
        console.error('Invalid cart in localStorage', e);
        localStorage.removeItem('cart');
      }
    }
  }, []);

  const loadBusinessStatus = async () => {
    try {
      const res = await api.get('/settings/business-status');
      setBusinessOpen(res.data.business_open);
    } catch (err) {
      console.error('Failed to load business status:', err);
      setBusinessOpen(true); // fail-safe
    }
  };

  // Real-time updates
  useEffect(() => {
    if (!socket) return;

    socket.on('menu-updated', (updatedDishes) => {
      setDishes(updatedDishes || []);
      setFilteredDishes(updatedDishes || []);
      setLastUpdated(new Date());
    });

    socket.on('stock-updated', (data) => {
      setDishes(prev =>
        prev.map(dish => {
          const update = data.updated?.find(u => u.dish_id === dish.id);
          if (update) {
            const newStock = dish.stock_quantity - update.quantity_reduced;
            return { ...dish, stock_quantity: Math.max(0, newStock) };
          }
          return dish;
        })
      );
    });

    socket.on('business-status-updated', (data) => {
      setBusinessOpen(data.business_open);
      if (!data.business_open) {
        showAlert('The cafeteria has been closed by staff. Ordering is no longer available.', 'Cafeteria Closed');
      } else {
        showAlert('The cafeteria is now open again!', 'Welcome Back');
      }
    });

    return () => {
      socket.off('menu-updated');
      socket.off('stock-updated');
      socket.off('business-status-updated');
    };
  }, [socket, showAlert]);

  const loadDishes = async (category = 'all') => {
    setLoading(true);
    setError('');
    try {
      let url = '/dishes';
      if (category !== 'all') url += `?category=${category}`;
      const res = await api.get(url);
      setDishes(res.data || []);
      setFilteredDishes(res.data || []);
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Menu loading error:', err);
      setError('Failed to load menu. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCategoryClick = (category) => {
    setActiveCategory(category);
    loadDishes(category);
  };

  const addToCart = (dish) => {
    if (!businessOpen) {
      showAlert('Sorry, the cafeteria is currently closed. Ordering is not available right now.', 'Cafeteria Closed');
      return;
    }

    if (dish.stock_quantity <= 0) {
      showAlert(`${dish.name} is currently out of stock!`, 'Out of Stock');
      return;
    }

    const currentInCart = cart.reduce((sum, item) => 
      item.id === dish.id ? sum + item.quantity : sum, 0
    );

    if (currentInCart + 1 > dish.stock_quantity) {
      showAlert(`Only ${dish.stock_quantity} ${dish.name} left in stock!`, 'Low Stock');
      return;
    }

    const newCart = [...cart, { ...dish, quantity: 1 }];
    setCart(newCart);
    localStorage.setItem('cart', JSON.stringify(newCart));
    showAlert(`${dish.name} added to cart!`, 'Added to Cart');
    window.dispatchEvent(new Event('cartUpdated'));
  };

  const getImageUrl = (imageUrl) => {
    if (!imageUrl) return 'https://via.placeholder.com/400x300?text=No+Image';
    const base = window.location.hostname === 'localhost' ? 'http://localhost:5000' : `http://${window.location.hostname}:5000`;
    return `${base}${imageUrl}`;
  };

  const getStockStatus = (qty) => {
    if (qty === 0) return { text: 'Out of Stock', class: 'out' };
    if (qty <= 10) return { text: 'Low Stock', class: 'low' };
    return { text: 'In Stock', class: 'ok' };
  };

  if (loading) {
    return (
      <div className="menu-wrapper">
        <Navbar />
        <div className="menu-container">
          <div className="loading-spinner">Loading menu...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="menu-wrapper">
        <Navbar />
        <div className="menu-container">
          <p className="error-message">{error}</p>
          <button onClick={() => window.location.reload()} className="retry-btn">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="menu-wrapper">
      <Navbar />
      <div className="menu-container">
        <header className="menu-header">
          <h1>🍽️ Today's Menu</h1>
          <p>Welcome, {currentUser?.name?.split(' ')[0] || 'Student'}! Choose your meal</p>
          <p className="last-updated">Menu last updated: {lastUpdated.toLocaleTimeString()}</p>
        </header>

        {/* Business Closed Notice */}
        {!businessOpen && (
          <div className="business-closed-notice">
            <h2>🔴 Cafeteria is Currently Closed</h2>
            <p>We are not accepting orders at the moment. Please check back later!</p>
          </div>
        )}

        {/* Category Filter Buttons with Icons */}
        <div className="category-filters">
          {categories.map(cat => (
            <button
              key={cat.value}
              className={`category-btn ${activeCategory === cat.value ? 'active' : ''}`}
              onClick={() => handleCategoryClick(cat.value)}
              disabled={!businessOpen}
            >
              <span className="category-icon">{cat.icon}</span>
              {cat.label}
            </button>
          ))}
        </div>

        {businessOpen ? (
          dishes.length === 0 ? (
            <div className="no-dishes">
              <p>No dishes available today. Check back later!</p>
            </div>
          ) : (
            <div className="dishes-grid">
              {filteredDishes.map((dish) => {
                const status = getStockStatus(dish.stock_quantity);
                return (
                  <div key={dish.id} className={`dish-card ${dish.stock_quantity === 0 ? 'out-of-stock' : ''}`}>
                    <div className="dish-image-container">
                      <img
                        src={getImageUrl(dish.image_url)}
                        alt={dish.name}
                        className="dish-image"
                        onError={(e) => {
                          e.target.src = 'https://via.placeholder.com/400x300?text=Image+Not+Found';
                        }}
                      />
                    </div>
                    <div className="dish-info">
                      <h3>{dish.name}</h3>
                      <span className={`category-tag ${dish.category}`}>
                        {dish.category.charAt(0).toUpperCase() + dish.category.slice(1)}
                      </span>
                      <p className="description">{dish.description || 'Delicious meal'}</p>
                      <p className="price">₦{Number(dish.price).toLocaleString()}</p>

                      <div className={`stock-status ${status.class}`}>
                        {status.text} ({dish.stock_quantity} left)
                      </div>

                      <div className="dish-footer">
                        <button
                          onClick={() => addToCart(dish)}
                          className="add-to-cart-btn"
                          disabled={dish.stock_quantity <= 0 || !businessOpen}
                        >
                          {dish.stock_quantity <= 0 
                            ? 'Out of Stock' 
                            : !businessOpen 
                              ? 'Cafeteria Closed' 
                              : 'Add to Cart'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : null}

        <div className="cart-link">
          <Link to="/student/cart" className="orange-btn large">
            🛒 View Cart ({cart.length})
          </Link>
        </div>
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

export default Menu;