import { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import { Link } from 'react-router-dom';
import './Dashboard.css';
import api from '../../api/api';
import { useSocket } from '../../context/SocketContext';

const OwnerDashboard = () => {
  const socket = useSocket();
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    activeStudents: 0,
    todayRevenue: 0,
    todayOrders: 0
  });
  const [topDishes, setTopDishes] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [statsRes, dishesRes, ordersRes] = await Promise.allSettled([
          api.get('/analytics/owner-report'),
          api.get('/analytics/owner-top-dishes'),
          api.get('/analytics/owner-recent')
        ]);

        if (statsRes.status === 'fulfilled') {
          setStats(statsRes.value.data);
        } else {
          console.error('Owner stats load error:', statsRes.reason);
        }

        if (dishesRes.status === 'fulfilled') {
          setTopDishes(dishesRes.value.data);
        } else {
          console.error('Owner top dishes load error:', dishesRes.reason);
        }

        if (ordersRes.status === 'fulfilled') {
          setRecentOrders(ordersRes.value.data || []);
        } else {
          console.error('Owner recent orders load error:', ordersRes.reason);
        }

        setLastUpdated(new Date());
      } catch (err) {
        console.error('Owner dashboard load error:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  // Real-time updates
  useEffect(() => {
    if (!socket) return;

    // New order placed
    socket.on('new-order', (newOrder) => {
      console.log('New order received (owner):', newOrder);

      setRecentOrders(prev => {
        // Avoid duplicate addition
        if (prev.some(o => o.id === newOrder.id)) {
          return prev;
        }
        return [newOrder, ...prev.slice(0, 4)]; // Keep top 5
      });

      // Increment stats ONLY if this order is truly new (check ID)
      setStats(prev => {
        if (prev.totalOrders >= newOrder.id) {
          // Already counted (e.g. duplicate event or re-fetch)
          return prev;
        }
        return {
          ...prev,
          totalOrders: prev.totalOrders + 1,
          totalRevenue: prev.totalRevenue + Number(newOrder.total),
          todayOrders: prev.todayOrders + 1,
          todayRevenue: prev.todayRevenue + Number(newOrder.total)
        };
      });

      setLastUpdated(new Date());
    });

    // Order updated (status change)
    socket.on('order-updated', (updatedOrder) => {
      console.log('Order updated (owner):', updatedOrder);
      setRecentOrders(prev =>
        prev.map(o => (o.id === updatedOrder.id ? updatedOrder : o))
      );
      setLastUpdated(new Date());
    });

    // Optional: full analytics refresh trigger
    socket.on('analytics-updated', () => {
      console.log('Full analytics refresh triggered');
      api.get('/analytics/owner-report').then(res => setStats(res.data));
      api.get('/analytics/owner-top-dishes').then(res => setTopDishes(res.data));
      api.get('/analytics/owner-recent').then(res => setRecentOrders(res.data || []));
      setLastUpdated(new Date());
    });

    return () => {
      socket.off('new-order');
      socket.off('order-updated');
      socket.off('analytics-updated');
    };
  }, [socket]);

  if (loading) {
    return (
      <div className="owner-dashboard-wrapper">
        <Navbar />
        <div className="owner-dashboard-container">
          <p className="loading-text">Loading owner dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="owner-dashboard-wrapper">
      <Navbar />
      <div className="owner-dashboard-container">
        <header className="dashboard-header">
          <h1>👑 Owner Dashboard</h1>
          <p>Business overview and performance insights</p>
          <p className="last-updated">
            Last updated: {lastUpdated.toLocaleTimeString()}
          </p>
        </header>

        {/* Key Stats Cards */}
        <div className="stats-grid">
          <div className="stat-card">
            <h3>Total Revenue</h3>
            <p className="stat-value">₦{stats.totalRevenue.toLocaleString()}</p>
          </div>
          <div className="stat-card">
            <h3>Total Orders</h3>
            <p className="stat-value">{stats.totalOrders.toLocaleString()}</p>
          </div>
          <div className="stat-card">
            <h3>Active Students</h3>
            <p className="stat-value">{stats.activeStudents}</p>
          </div>
          <div className="stat-card highlight">
            <h3>Today's Revenue</h3>
            <p className="stat-value">₦{stats.todayRevenue.toLocaleString()}</p>
            <small>{stats.todayOrders} orders today</small>
          </div>
        </div>

        {/* Top Dishes */}
        <div className="section">
          <h2>🔥 Top Performing Dishes</h2>
          {topDishes.length === 0 ? (
            <p className="no-data">No sales data yet</p>
          ) : (
            <div className="top-dishes-list">
              {topDishes.map((dish, index) => (
                <div key={dish.id || index} className="dish-item">
                  <span className="rank">#{index + 1}</span>
                  <div className="dish-info">
                    <p className="dish-name">{dish.name}</p>
                    <p className="dish-sales">{dish.orders} orders • ₦{dish.revenue.toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Orders */}
        <div className="section">
          <h2>📋 Recent Orders</h2>
          {recentOrders.length === 0 ? (
            <p className="no-data">No recent orders</p>
          ) : (
            <div className="orders-list">
              {recentOrders.map(order => (
                <div key={order.id} className="order-item">
                  <div className="order-main">
                    <p className="order-id">Order #{order.id}</p>
                    <p className="order-student">{order.student_name} ({order.matric || 'N/A'})</p>
                  </div>
                  <div className="order-details">
                    <p className="order-total">₦{order.total.toLocaleString()}</p>
                    <p className="order-time">
                      {new Date(order.created_at).toLocaleString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: 'numeric',
                        month: 'short'
                      })}
                    </p>
                    <span className={`status ${order.status}`}>
                      {order.status === 'pending' ? 'Pending' : 'Paid'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="analytics-link" style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link to="/owner/analytics" className="orange-btn large">
            📊 View Full Analytics & Charts
          </Link>
          <Link to="/owner/feedback" className="orange-btn large">
            💬 View Student Feedback
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OwnerDashboard;