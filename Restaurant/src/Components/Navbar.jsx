import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import './Navbar.css';

const Navbar = () => {
  const { theme, toggleTheme, accent, setAccentColor, ACCENTS } = useTheme();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const navigate = useNavigate();

  const updateAuthState = () => {
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('role');

    if (token && role) {
      setIsLoggedIn(true);
      setUserRole(role);
    } else {
      setIsLoggedIn(false);
      setUserRole('');
    }

    updateCartCount();
  };

  const updateCartCount = () => {
    if (userRole !== 'student') {
      setCartCount(0);
      return;
    }

    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      try {
        const cartItems = JSON.parse(savedCart);
        setCartCount(Array.isArray(cartItems) ? cartItems.length : 0);
      } catch (e) {
        setCartCount(0);
      }
    } else {
      setCartCount(0);
    }
  };

  useEffect(() => {
    updateAuthState();

    // Listen for user changes (login/logout)
    window.addEventListener('userChanged', updateAuthState);
    // Listen for cart updates
    window.addEventListener('cartUpdated', updateCartCount);

    return () => {
      window.removeEventListener('userChanged', updateAuthState);
      window.removeEventListener('cartUpdated', updateCartCount);
    };
  }, [userRole]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('currentUser');
    localStorage.removeItem('cart');

    window.dispatchEvent(new Event('userChanged'));

    setIsLoggedIn(false);
    setUserRole('');
    setCartCount(0);
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="nav-container">
        <Link to="/" className="nav-logo">
          🍽️ NEU Restaurant
        </Link>

        {!isLoggedIn ? (
          <div className="auth-buttons">
            <Link to="/login" className="orange-btn">
              Login
            </Link>
          </div>
        ) : (
          <>
            <ul className={`nav-menu ${mobileMenuOpen ? 'active' : ''}`}>
              {/* Student Links */}
              {userRole === 'student' && (
                <>
                  <li><Link to="/menu" onClick={() => setMobileMenuOpen(false)}>📋 Menu</Link></li>
                  <li>
                    <Link to="/student/cart" onClick={() => setMobileMenuOpen(false)}>
                      🛒 Cart ({cartCount})
                    </Link>
                  </li>
                  <li><Link to="/student/dashboard" onClick={() => setMobileMenuOpen(false)}>📊 Dashboard</Link></li>
                  <li><Link to="/student/feedback" onClick={() => setMobileMenuOpen(false)}>📝 Feedback</Link></li>
                </>
              )}

              {/* Staff Links */}
{userRole === 'staff' && (
  <>
    <li><Link to="/staff/dashboard" onClick={() => setMobileMenuOpen(false)}>🏠 Staff Dashboard</Link></li>
    <li><Link to="/staff/menu" onClick={() => setMobileMenuOpen(false)}>🍔 Menu Management</Link></li>
    <li><Link to="/staff/orders" onClick={() => setMobileMenuOpen(false)}>📦 Orders</Link></li>
    <li><Link to="/staff/credit-wallet" onClick={() => setMobileMenuOpen(false)}>💰 Credit Wallet</Link></li>
  </>
)}

              {/* Owner Links */}
              {userRole === 'owner' && (
                <>
                  <li><Link to="/owner/dashboard" onClick={() => setMobileMenuOpen(false)}>👑 Owner Dashboard</Link></li>
                  <li><Link to="/owner/analytics" onClick={() => setMobileMenuOpen(false)}>📊 Analytics</Link></li>
                  <li><Link to="/owner/feedback" onClick={() => setMobileMenuOpen(false)}>💬 Feedback</Link></li>
                </>
              )}

              {/* Admin Links */}
              {userRole === 'admin' && (
                <>
                  <li><Link to="/admin/dashboard" onClick={() => setMobileMenuOpen(false)}>⚡ Admin Dashboard</Link></li>
                  <li><Link to="/admin/register-students" onClick={() => setMobileMenuOpen(false)}>📝 Register Students</Link></li>
                  <li><Link to="/admin/students" onClick={() => setMobileMenuOpen(false)}>👥 Manage Students</Link></li>
                  <li><Link to="/admin/feedback" onClick={() => setMobileMenuOpen(false)}>💬 Feedback</Link></li>
                  <li><Link to="/owner/analytics" onClick={() => setMobileMenuOpen(false)}>📊 Analytics</Link></li>
                </>
              )}

              <li className="accent-colors">
                {Object.entries(ACCENTS).map(([key, val]) => (
                  <button
                    key={key}
                    onClick={() => setAccentColor(key)}
                    className={`accent-dot ${accent === key ? 'active' : ''}`}
                    style={{ background: val.primary }}
                    title={val.name}
                  />
                ))}
              </li>
              <li>
                <button onClick={toggleTheme} className="theme-toggle-btn" title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
                  {theme === 'light' ? '🌙' : '☀️'}
                </button>
              </li>
              <li>
                <button onClick={handleLogout} className="logout-btn">
                  Logout
                </button>
              </li>
            </ul>

            <div
              className="hamburger"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              <span className="bar"></span>
              <span className="bar"></span>
              <span className="bar"></span>
            </div>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;