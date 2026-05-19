import { useState, useEffect, useMemo } from 'react';
import Navbar from '../../components/Navbar';
import './AnalyticsDashboard.css';
import api from '../../api/api';
import { Bar, Line } from 'react-chartjs-2';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import { useSocket } from '../../context/SocketContext';
import { playNotificationSound } from '../../utils/notificationSound';
import { useTheme } from '../../context/ThemeContext';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

const getCSSVar = (name) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const AnalyticsDashboard = () => {
  const socket = useSocket();
  const { theme, accent } = useTheme();
  const [report, setReport] = useState({
    todayRevenue: 0,
    todayOrders: 0,
    weekRevenue: 0,
    weekOrders: 0,
    topDishes: []
  });
  const [salesData, setSalesData] = useState({ labels: [], revenue: [], orders: [] });
  const [topupsData, setTopupsData] = useState({ labels: [], amounts: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(new Date());

  const loadAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const [reportRes, salesRes, topupsRes] = await Promise.all([
        api.get('/analytics/report'),
        api.get('/analytics/sales'),
        api.get('/analytics/topups')
      ]);

      setReport(reportRes.data || {});
      setSalesData({
        labels: salesRes.data?.labels || [],
        revenue: salesRes.data?.revenue?.map(Number) || [],
        orders: salesRes.data?.orders?.map(Number) || []
      });
      setTopupsData({
        labels: topupsRes.data?.labels || [],
        amounts: topupsRes.data?.amounts?.map(Number) || []
      });
      setLastUpdated(new Date());
    } catch (err) {
      console.error('Analytics load error:', err);
      setError('Failed to load analytics data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, []);

  // Real-time updates
  useEffect(() => {
    if (!socket) return;

    // New order placed → update summary and sales chart
    socket.on('new-order', (newOrder) => {
      playNotificationSound();
      console.log('New order in analytics:', newOrder);
      setReport(prev => ({
        ...prev,
        todayOrders: prev.todayOrders + 1,
        todayRevenue: prev.todayRevenue + Number(newOrder.total),
        weekOrders: prev.weekOrders + 1,
        weekRevenue: prev.weekRevenue + Number(newOrder.total)
      }));
      setLastUpdated(new Date());

      // Re-fetch sales chart for accuracy
      api.get('/analytics/sales').then(res => {
        setSalesData({
          labels: res.data?.labels || [],
          revenue: res.data?.revenue?.map(Number) || [],
          orders: res.data?.orders?.map(Number) || []
        });
      });
    });

    // Wallet top-up → update top-ups chart and summary
    socket.on('wallet-updated', (data) => {
      console.log('Wallet updated in analytics:', data);
      // Re-fetch top-ups chart
      api.get('/analytics/topups').then(res => {
        setTopupsData({
          labels: res.data?.labels || [],
          amounts: res.data?.amounts?.map(Number) || []
        });
      });
      // Re-fetch report for updated revenue if needed
      api.get('/analytics/report').then(res => setReport(res.data || {}));
      setLastUpdated(new Date());
    });

    // Full refresh trigger (e.g. bulk actions, menu changes)
    socket.on('analytics-updated', () => {
      console.log('Full analytics refresh triggered');
      loadAnalytics();
    });

    return () => {
      socket.off('new-order');
      socket.off('wallet-updated');
      socket.off('analytics-updated');
    };
  }, [socket]);

  const salesChartData = useMemo(() => {
    const accent = getCSSVar('--accent-primary') || '#f97316';
    const accentLight = getCSSVar('--accent-light') || 'rgba(249,115,22,0.2)';
    const success = getCSSVar('--success') || '#16a34a';
    const successLight = getCSSVar('--success-light') || 'rgba(22,163,74,0.2)';
    return {
      labels: salesData.labels,
      datasets: [
        {
          label: 'Revenue (₦)',
          data: salesData.revenue,
          borderColor: accent,
          backgroundColor: accentLight,
          fill: true,
          tension: 0.4
        },
        {
          label: 'Orders',
          data: salesData.orders,
          borderColor: success,
          backgroundColor: successLight,
          fill: true,
          tension: 0.4,
          yAxisID: 'y1'
        }
      ]
    };
  }, [salesData, theme, accent]);

  const topDishesData = useMemo(() => {
    const accent = getCSSVar('--accent-primary') || '#f97316';
    const accentHover = getCSSVar('--accent-hover') || '#ea580c';
    const danger = getCSSVar('--danger') || '#dc2626';
    const success = getCSSVar('--success') || '#16a34a';
    return {
      labels: report.topDishes?.map(d => d.name) || [],
      datasets: [{
        label: 'Revenue (₦)',
        data: report.topDishes?.map(d => Number(d.revenue)) || [],
        backgroundColor: [accent, accentHover, danger, success, '#7c3aed']
      }]
    };
  }, [report.topDishes, theme, accent]);

  const topupsChartData = useMemo(() => {
    const violet = '#7c3aed';
    const violetLight = 'rgba(124,58,237,0.2)';
    return {
      labels: topupsData.labels,
      datasets: [{
        label: 'Top-ups (₦)',
        data: topupsData.amounts,
        borderColor: violet,
        backgroundColor: violetLight,
        fill: true,
        tension: 0.4
      }]
    };
  }, [topupsData, theme]);

  const chartOptions = useMemo(() => {
    const textColor = getCSSVar('--text-secondary') || '#666';
    const gridColor = getCSSVar('--border') || '#e5e7eb';
    return {
      responsive: true,
      plugins: {
        legend: {
          position: 'top',
          labels: { color: textColor }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { color: textColor },
          grid: { color: gridColor }
        },
        y1: {
          position: 'right',
          beginAtZero: true,
          ticks: { color: textColor },
          grid: { drawOnChartArea: false }
        },
        x: {
          ticks: { color: textColor },
          grid: { color: gridColor }
        }
      }
    };
  }, [theme, accent]);

  if (loading) {
    return (
      <div className="analytics-wrapper">
        <Navbar />
        <div className="analytics-container">
          <><LoadingSkeleton type="stats" count={2} /><LoadingSkeleton type="card" count={3} /></>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="analytics-wrapper">
        <Navbar />
        <div className="analytics-container">
          <p className="error-message">{error}</p>
          <button onClick={loadAnalytics} className="retry-btn">
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="analytics-wrapper">
      <Navbar />
      <div className="analytics-container">
        <h1>📊 Analytics Dashboard</h1>
        <p>Sales reports and insights</p>
        <p className="last-updated">Last updated: {lastUpdated.toLocaleTimeString()} </p>

        <div className="summary-cards">
          <div className="summary-card">
            <h3>Today</h3>
            <p>Revenue: ₦{report.todayRevenue?.toLocaleString() || '0'}</p>
            <p>Orders: {report.todayOrders || 0}</p>
          </div>
          <div className="summary-card">
            <h3>This Week</h3>
            <p>Revenue: ₦{report.weekRevenue?.toLocaleString() || '0'}</p>
            <p>Orders: {report.weekOrders || 0}</p>
          </div>
        </div>

        <div className="charts-grid">
          <div className="chart-card">
            <h2>Daily Sales (Last 30 Days)</h2>
            {salesData.labels.length > 0 ? (
              <Line data={salesChartData} options={chartOptions} />
            ) : (
              <p className="no-data">No sales data yet</p>
            )}
          </div>

          <div className="chart-card">
            <h2>Top Dishes</h2>
            {report.topDishes?.length > 0 ? (
              <Bar data={topDishesData} options={chartOptions} />
            ) : (
              <p className="no-data">No top dishes yet</p>
            )}
          </div>

          <div className="chart-card">
            <h2>Wallet Top-ups (Last 30 Days)</h2>
            {topupsData.labels.length > 0 ? (
              <Line data={topupsChartData} options={chartOptions} />
            ) : (
              <p className="no-data">No top-ups yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsDashboard;