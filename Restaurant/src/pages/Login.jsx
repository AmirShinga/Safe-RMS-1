import { useState } from 'react';
import './Login.css';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api/api';

const Login = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!identifier.trim() || !password) {
      setError('Please enter your matric number/email and password');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await api.post('/auth/login', {
        identifier: identifier.trim(),
        password
      });

      // Save authentication data
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('role', res.data.user.role);
      localStorage.setItem('currentUser', JSON.stringify(res.data.user));

      // Trigger context update
      window.dispatchEvent(new Event('userChanged'));

      // Role-based redirect
      const role = res.data.user.role;
      if (role === 'student') {
        navigate('/menu');
      } else if (role === 'staff') {
        navigate('/staff/dashboard');
      } else if (role === 'owner') {
        navigate('/owner/dashboard');
      } else if (role === 'admin') {
        navigate('/admin/dashboard');
      } else {
        navigate('/');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-card">
          <div className="login-header">
            <h1>🍽️ NEU Restaurant</h1>
            <p>Welcome back! Please login to continue</p>
          </div>

          {/* Standard form with autocomplete enabled */}
          <form onSubmit={handleSubmit} autoComplete="on">
            {/* Hidden fake fields to prevent autofill bugs in some browsers */}
            <input type="text" style={{ display: 'none' }} name="fakeuser" />
            <input type="password" style={{ display: 'none' }} name="fakepass" />

            <div className="input-group">
              <label htmlFor="identifier">Matric Number or Email</label>
              <input
                id="identifier"
                type="text"
                name="username" // Helps browser recognize as username
                autoComplete="username" // Critical for password manager
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="e.g., NEU/22/23/SEN/00058 or amir.habu@student.neu.edu.ng"
                required
                disabled={loading}
              />
            </div>

            <div className="input-group">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                name="current-password"
                autoComplete="current-password" // Critical for password manager
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />
            </div>

            {error && <p className="error-message">{error}</p>}

            <button type="submit" className="orange-btn login-btn" disabled={loading}>
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
            <p className="forgot-password">
              <Link to="/forgot-password">Forgot Password?</Link>
            </p>
        </div>
      </div>
    </div>
  );
};

export default Login;