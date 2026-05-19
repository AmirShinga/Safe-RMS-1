import { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import { Link } from 'react-router-dom';
import './Dashboard.css';
import api from '../../api/api';
import LoadingSkeleton from '../../components/LoadingSkeleton';

const StaffDashboard = () => {
  const [stats, setStats] = useState({
    totalOrders: 0,
    pendingApprovals: 0,
    totalDishes: 0
  });
  const [loading, setLoading] = useState(true);

  // Load stats from backend
  useEffect(() => {
    const loadStats = async () => {
      try {
        const [ordersRes, dishesRes] = await Promise.all([
          api.get('/orders/staff'),
          api.get('/dishes')
        ]);

        const orderList = ordersRes.data.orders || ordersRes.data || [];
        const pending = orderList.filter(o => o.status === 'pending').length;

        setStats({
          totalOrders: orderList.length,
          pendingApprovals: pending,
          totalDishes: dishesRes.data.length
        });
      } catch (err) {
        console.error('Failed to load stats', err);
        // Fallback values
        setStats({
          totalOrders: 0,
          pendingApprovals: 0,
          totalDishes: 0
        });
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, []);

  if (loading) {
    return (
      <div className="staff-dashboard-wrapper">
        <Navbar />
        <div className="staff-dashboard-container">
          <LoadingSkeleton type="stats" count={3} />
        </div>
      </div>
    );
  }

  return (
    <div className="staff-dashboard-wrapper">
      <Navbar />
      <div className="staff-dashboard-container">
        <header className="staff-dashboard-header">
          <h1>Staff Dashboard 👨‍💼</h1>
          <p>Manage restaurant operations efficiently</p>
        </header>

        <div className="staff-stats-grid">
          <Link to="/staff/menu" className="stat-card dishes">
            <div className="card-icon">🍔</div>
            <h2>Menu Management</h2>
            <p className="stat-value">{stats.totalDishes}</p>
            <p className="stat-label">Dishes Available</p>
          </Link>

          <Link to="/staff/orders" className="stat-card orders">
            <div className="card-icon">📦</div>
            <h2>Orders</h2>
            <p className="stat-value">{stats.totalOrders}</p>
            <p className="stat-label">Total Orders</p>
            {stats.pendingApprovals > 0 && (
              <span className="pending-badge">{stats.pendingApprovals} Pending</span>
            )}
          </Link>

          <Link to="/staff/credit-wallet" className="stat-card wallet">
            <div className="card-icon">💳</div>
            <h2>Credit Student</h2>
            <p className="stat-value">₦</p>
            <p className="stat-label">Credit / Withdraw Wallet</p>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default StaffDashboard;