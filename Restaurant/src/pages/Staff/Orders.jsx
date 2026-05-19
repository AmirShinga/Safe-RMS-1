import { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import './Orders.css';
import api from '../../api/api';
import { useSocket } from '../../context/SocketContext';
import { useCustomAlert } from '../../hooks/useCustomAlert';
import CustomModal from '../../components/CustomModal';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import Pagination from '../../components/Pagination';
import { playNotificationSound } from '../../utils/notificationSound';

const StaffOrders = () => {
  const socket = useSocket();
  const { modalState, showAlert, showConfirm, closeModal } = useCustomAlert();

  const [orders, setOrders] = useState([]);
  const [filteredOrders, setFilteredOrders] = useState([]);

  // Filters
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [studentSearch, setStudentSearch] = useState('');
  const [locationSearch, setLocationSearch] = useState('');

  const [activeTab, setActiveTab] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approvingId, setApprovingId] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const loadOrders = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get('/orders/staff', { params: { page, limit: 50 } });
        setOrders(res.data.orders || []);
        setFilteredOrders(res.data.orders || []);
        setTotalPages(res.data.totalPages || 1);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load orders');
      } finally {
        setLoading(false);
      }
    };
    loadOrders();
  }, [page]);

  useEffect(() => {
    if (!socket) return;

    socket.on('new-order', (newOrder) => {
      setOrders(prev => [newOrder, ...prev]);

      playNotificationSound();
      const paymentLabel = newOrder.payment_method === 'wallet' ? 'Wallet' : 'Bank Transfer';
      showAlert(`New ${paymentLabel} order received (#${newOrder.id} — ₦${Number(newOrder.total).toLocaleString()})`, 'New Order');
    });

    socket.on('order-updated', (updatedOrder) => {
      setOrders(prev =>
        prev.map(o => (o.id === updatedOrder.id ? updatedOrder : o))
      );
    });

    return () => {
      socket.off('new-order');
      socket.off('order-updated');
    };
  }, [socket]);

  const applyFilters = (baseOrders = orders) => {
    let result = baseOrders;

    // Date filter
    if (startDate || endDate) {
      const start = startDate ? new Date(startDate) : new Date(0);
      const end = endDate ? new Date(endDate) : new Date();
      end.setHours(23, 59, 59, 999);

      result = result.filter(order => {
        const orderDate = new Date(order.created_at);
        return orderDate >= start && orderDate <= end;
      });
    }

    // Student search
    if (studentSearch.trim()) {
      const query = studentSearch.toLowerCase().trim();
      result = result.filter(order => {
        const name = (order.student_name || '').toLowerCase();
        const matric = (order.matric || '').toLowerCase();
        return name.includes(query) || matric.includes(query);
      });
    }

    // Location search
    if (locationSearch.trim()) {
      const query = locationSearch.toLowerCase().trim();
      result = result.filter(order => {
        const loc = (order.location || '').toLowerCase();
        return loc.includes(query);
      });
    }

    setFilteredOrders(result);
  };

  useEffect(() => {
    applyFilters();
  }, [startDate, endDate, studentSearch, locationSearch, orders]);

  const clearAllFilters = () => {
    setStartDate('');
    setEndDate('');
    setStudentSearch('');
    setLocationSearch('');
    setFilteredOrders(orders);
    showAlert('All filters cleared – showing all orders', 'Filters Reset');
  };

  const approvePayment = async (id) => {
    showConfirm(
      'Are you sure you want to mark this bank transfer as paid?',
      async () => {
        if (approvingId === id) return;
        setApprovingId(id);

        try {
          await api.patch(`/orders/${id}/approve`);

          setOrders(prev =>
            prev.map(o => o.id === id ? { ...o, status: 'paid' } : o)
          );

          showAlert('Payment approved successfully!', 'Success');
        } catch (err) {
          showAlert(err.response?.data?.message || 'Approval failed', 'Error');
        } finally {
          setApprovingId(null);
        }
      },
      'Approve Payment',
      'Yes, Approve',
      'No, Cancel'
    );
  };

  const toggleDelivered = async (id, currentDelivered, paymentMethod) => {
    const newDelivered = currentDelivered === 1 ? 0 : 1;
    const action = newDelivered === 1 ? 'mark as delivered' : 'mark as not delivered';

    showConfirm(
      `Are you sure you want to ${action}?`,
      async () => {
        try {
          await api.patch(`/orders/${id}/delivered`, { delivered: newDelivered });

          setOrders(prev =>
            prev.map(o => o.id === id ? { ...o, delivered: newDelivered } : o)
          );
        } catch (err) {
          showAlert('Failed to update delivery status', 'Error');
        }
      },
      'Update Delivery Status',
      'Yes',
      'No'
    );
  };

  // Group filtered orders for tabs
  const pending = filteredOrders.filter(o => o.payment_method === 'bank_transfer' && o.status === 'pending');
  const approved = filteredOrders.filter(o => o.payment_method === 'bank_transfer' && o.status === 'paid');
  const wallet = filteredOrders.filter(o => o.payment_method === 'wallet');

  if (loading) return <div className="staff-orders-page"><Navbar /><div className="orders-container"><LoadingSkeleton type="table" count={10} /></div></div>;

  return (
    <div className="staff-orders-page">
      <Navbar />

      <main className="orders-container">
        <header>
          <h1>Orders Dashboard</h1>
          <p>Manage and track all student orders</p>
        </header>

        {/* Filters */}
        <div className="controls-bar">
          <div className="search-group">
            <input
              type="text"
              placeholder="Search student name or matric..."
              value={studentSearch}
              onChange={e => setStudentSearch(e.target.value)}
              className="search-input"
            />
            <input
              type="text"
              placeholder="Search location (restaurant/hostel)..."
              value={locationSearch}
              onChange={e => setLocationSearch(e.target.value)}
              className="search-input"
            />
          </div>

          <div className="date-filter">
            <label>Filter by date:</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
            <span>–</span>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
          </div>

          <div className="filter-actions">
            <button className="btn primary" onClick={applyFilters}>Apply Filters</button>
            <button className="btn secondary" onClick={clearAllFilters}>Clear All</button>
          </div>

          {/* Tabs */}
          <div className="orders-tabs">
            <button className={`tab ${activeTab === 'pending' ? 'active' : ''}`} onClick={() => { setActiveTab('pending'); setPage(1); }}>
              Pending ({pending.length})
            </button>
            <button className={`tab ${activeTab === 'approved' ? 'active' : ''}`} onClick={() => { setActiveTab('approved'); setPage(1); }}>
              Approved ({approved.length})
            </button>
            <button className={`tab ${activeTab === 'wallet' ? 'active' : ''}`} onClick={() => { setActiveTab('wallet'); setPage(1); }}>
              Wallet ({wallet.length})
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="orders-content">
          {activeTab === 'pending' && (
            <OrderTable
              orders={pending}
              title="Pending Bank Transfer Orders"
              emptyMessage="No pending bank transfer orders found"
              showApproveButton
              approvingId={approvingId}
              onApprove={approvePayment}
              onToggleDelivered={toggleDelivered}
            />
          )}

          {activeTab === 'approved' && (
            <OrderTable
              orders={approved}
              title="Approved Bank Transfer Orders"
              emptyMessage="No approved bank transfer orders found"
              onToggleDelivered={toggleDelivered}
            />
          )}

          {activeTab === 'wallet' && (
            <OrderTable
              orders={wallet}
              title="Wallet Orders"
              emptyMessage="No wallet orders found"
              onToggleDelivered={toggleDelivered}
            />
          )}
        </div>

        <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
      </main>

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

// Reusable Table Component
const OrderTable = ({ orders, title, emptyMessage, showApproveButton = false, approvingId, onApprove, onToggleDelivered }) => {
  if (orders.length === 0) {
    return <p className="empty-message">{emptyMessage}</p>;
  }

  return (
    <>
      <h2>{title}</h2>
      <div className="table-container">
        <table className="orders-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Student</th>
              <th>Date</th>
              <th>Items</th>
              <th>Total</th>
              <th>Location</th>
              <th>Delivered</th>
              {showApproveButton && <th>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {orders.map(order => (
              <tr 
                key={order.id} 
                className={order.delivered === 1 ? 'delivered-row' : 'not-delivered-row'}
              >
                <td>#{order.id}</td>
                <td>
                  {order.student_name || '—'}<br />
                  <small>{order.matric || '—'}</small>
                </td>
                <td>
                  {new Date(order.created_at).toLocaleDateString()}<br />
                  <small>{new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
                </td>
                <td>{order.items || '—'}</td>
                <td className="total">₦{Number(order.total).toLocaleString()}</td>
                <td>{order.location || '—'}</td>
                <td>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={order.delivered === 1}
                      onChange={() => onToggleDelivered?.(order.id, order.delivered, order.payment_method)}
                    />
                    <span className="slider"></span>
                  </label>
                </td>
                {showApproveButton && (
                  <td>
                    <button
                      className="approve-btn"
                      disabled={approvingId === order.id}
                      onClick={() => onApprove?.(order.id)}
                    >
                      {approvingId === order.id ? 'Approving...' : 'Approve'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};

export default StaffOrders;