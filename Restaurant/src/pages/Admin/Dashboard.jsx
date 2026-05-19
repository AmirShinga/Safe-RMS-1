import { useState, useEffect, useMemo } from 'react';
import Navbar from '../../components/Navbar';
import { Link } from 'react-router-dom';
import './Dashboard.css';
import api from '../../api/api';
import CustomModal from '../../components/CustomModal';
import { useCustomAlert } from '../../hooks/useCustomAlert';
import { useSocket } from '../../context/SocketContext';
import LoadingSkeleton from '../../components/LoadingSkeleton';
import Pagination from '../../components/Pagination';
import { playNotificationSound } from '../../utils/notificationSound';

const AdminDashboard = () => {
  const socket = useSocket();
  const { modalState, showAlert, showConfirm, closeModal } = useCustomAlert();
  const [students, setStudents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeOrdersTab, setActiveOrdersTab] = useState('all');
  const [orderPage, setOrderPage] = useState(1);
  const [orderTotalPages, setOrderTotalPages] = useState(1);

  const pendingBankOrders = useMemo(
    () => allOrders.filter(o => o.payment_method === 'bank_transfer' && o.status === 'pending'),
    [allOrders]
  );
  const approvedBankOrders = useMemo(
    () => allOrders.filter(o => o.payment_method === 'bank_transfer' && o.status === 'paid'),
    [allOrders]
  );
  const walletOrders = useMemo(
    () => allOrders.filter(o => o.payment_method === 'wallet'),
    [allOrders]
  );

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [studentsRes, staffRes] = await Promise.all([
          api.get('/admin/students'),
          api.get('/admin/staff')
        ]);
        setStudents(studentsRes.data || []);
        setStaff(staffRes.data || []);
      } catch (err) {
        console.error('Failed to load students/staff', err);
      }
    };
    loadInitial();
  }, []);

  useEffect(() => {
    if (!socket) return;

    socket.on('new-order', (newOrder) => {
      playNotificationSound();
      showAlert(`New order received (#${newOrder.id} — ₦${Number(newOrder.total).toLocaleString()})`, 'New Order');
    });

    return () => {
      socket.off('new-order');
    };
  }, [socket]);

  useEffect(() => {
    const loadOrders = async () => {
      try {
        const res = await api.get('/admin/payments', { params: { page: orderPage, limit: 50 } });
        setAllOrders(res.data.orders || []);
        setOrderTotalPages(res.data.totalPages || 1);
      } catch (err) {
        console.error('Failed to load orders', err);
        showAlert('Failed to load orders');
      } finally {
        setLoading(false);
      }
    };
    loadOrders();
  }, [orderPage]);

  const createStaff = async () => {
    const name = prompt('Staff Name:');
    const email = prompt('Staff Email:');
    const password = prompt('Staff Password:');

    if (!name || !email || !password) return;

    try {
      await api.post('/admin/staff', { name, email, password });
      showAlert('Staff account created successfully!', 'Success');
      const res = await api.get('/admin/staff');
      setStaff(res.data);
    } catch (err) {
      showAlert(err.response?.data?.message || 'Failed to create staff', 'Error');
    }
  };

  const editPassword = async (userId) => {
    const newPassword = prompt('Enter new password:');
    if (!newPassword) return;

    try {
      await api.patch(`/admin/user/${userId}/password`, { password: newPassword });
      showAlert('Password updated successfully!', 'Success');
    } catch (err) {
      showAlert(err.response?.data?.message || 'Failed to update password', 'Error');
    }
  };

  if (loading) {
    return (
      <div className="admin-dashboard-wrapper">
        <Navbar />
        <div className="admin-dashboard-container">
          <><LoadingSkeleton type="stats" count={3} /><LoadingSkeleton type="table" count={5} /></>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard-wrapper">
      <Navbar />
      <div className="admin-dashboard-container">
        <header className="admin-header">
          <div className="header-title">
            <h1>⚡ Admin Dashboard</h1>
            <p>Full system control and oversight</p>
          </div>
          <div className="header-actions">
          </div>
        </header>

        {/* Registered Students */}
        <section className="admin-section">
          <h2>Registered Students ({students.length})</h2>
          <div className="table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Matric Number</th>
                  <th>Email</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {students.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="no-data">No students registered yet</td>
                  </tr>
                ) : (
                  students.map(student => (
                    <tr key={student.id}>
                      <td>{student.name}</td>
                      <td>{student.matric || '-'}</td>
                      <td>{student.email || '-'}</td>
                      <td>
                        <button 
                          onClick={() => editPassword(student.id)} 
                          className="action-btn edit"
                        >
                          Reset Password
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Staff Accounts */}
        <section className="admin-section">
          <h2>Staff Accounts ({staff.length})</h2>
          <button onClick={createStaff} className="create-btn">
            + Create New Staff
          </button>
          <div className="table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {staff.length === 0 ? (
                  <tr>
                    <td colSpan="3" className="no-data">No staff accounts yet</td>
                  </tr>
                ) : (
                  staff.map(s => (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>{s.email}</td>
                      <td>
                        <button 
                          onClick={() => editPassword(s.id)} 
                          className="action-btn edit"
                        >
                          Reset Password
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Orders & Payments - Tabs */}
        <section className="admin-section">
          <h2>Orders & Payments ({pendingBankOrders.length + approvedBankOrders.length + walletOrders.length})</h2>

          <div className="orders-tabs">
            <button
              className={`orders-tab ${activeOrdersTab === 'all' ? 'active' : ''}`}
              onClick={() => { setActiveOrdersTab('all'); setOrderPage(1); }}
            >
              All
            </button>
            <button
              className={`orders-tab ${activeOrdersTab === 'pending-bank' ? 'active' : ''}`}
              onClick={() => { setActiveOrdersTab('pending-bank'); setOrderPage(1); }}
            >
              Pending Bank Transfer ({pendingBankOrders.length})
            </button>
            <button
              className={`orders-tab ${activeOrdersTab === 'approved-bank' ? 'active' : ''}`}
              onClick={() => { setActiveOrdersTab('approved-bank'); setOrderPage(1); }}
            >
              Approved Bank Transfer ({approvedBankOrders.length})
            </button>
            <button
              className={`orders-tab ${activeOrdersTab === 'wallet' ? 'active' : ''}`}
              onClick={() => { setActiveOrdersTab('wallet'); setOrderPage(1); }}
            >
              Wallet Orders ({walletOrders.length})
            </button>
          </div>

          {/* Pending Bank Transfer Orders */}
          {(activeOrdersTab === 'all' || activeOrdersTab === 'pending-bank') && (
            <>
              <h3>Pending Bank Transfer Orders ({pendingBankOrders.length})</h3>
              <div className="table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Student</th>
                      <th>Matric Number</th>
                      <th>Email</th>
                      <th>Total</th>
                      <th>Method</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingBankOrders.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="no-data">No pending bank transfer orders</td>
                      </tr>
                    ) : (
                      pendingBankOrders.map(order => (
                        <tr key={order.id}>
                          <td>#{order.id}</td>
                          <td>{order.student_name || 'Unknown'}</td>
                          <td>{order.matric || '-'}</td>
                          <td>{order.email || '-'}</td>
                          <td>₦{Number(order.total).toLocaleString()}</td>
                          <td>Bank Transfer</td>
                          <td>
                            <span className="status-badge pending">Pending</span>
                          </td>
                          <td>{new Date(order.created_at).toLocaleDateString('en-GB')}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Approved Bank Transfer Orders */}
          {(activeOrdersTab === 'all' || activeOrdersTab === 'approved-bank') && (
            <>
              <h3>Approved Bank Transfer Orders ({approvedBankOrders.length})</h3>
              <div className="table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Student</th>
                      <th>Matric Number</th>
                      <th>Email</th>
                      <th>Total</th>
                      <th>Method</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {approvedBankOrders.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="no-data">No approved bank transfer orders</td>
                      </tr>
                    ) : (
                      approvedBankOrders.map(order => (
                        <tr key={order.id}>
                          <td>#{order.id}</td>
                          <td>{order.student_name || 'Unknown'}</td>
                          <td>{order.matric || '-'}</td>
                          <td>{order.email || '-'}</td>
                          <td>₦{Number(order.total).toLocaleString()}</td>
                          <td>Bank Transfer</td>
                          <td>
                            <span className="status-badge paid">Paid</span>
                          </td>
                          <td>{new Date(order.created_at).toLocaleDateString('en-GB')}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Wallet Orders */}
          {(activeOrdersTab === 'all' || activeOrdersTab === 'wallet') && (
            <>
              <h3>Wallet Orders ({walletOrders.length})</h3>
              <div className="table-container">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Student</th>
                      <th>Matric Number</th>
                      <th>Email</th>
                      <th>Total</th>
                      <th>Method</th>
                      <th>Status</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {walletOrders.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="no-data">No wallet orders</td>
                      </tr>
                    ) : (
                      walletOrders.map(order => (
                        <tr key={order.id}>
                          <td>#{order.id}</td>
                          <td>{order.student_name || 'Unknown'}</td>
                          <td>{order.matric || '-'}</td>
                          <td>{order.email || '-'}</td>
                          <td>₦{Number(order.total).toLocaleString()}</td>
                          <td>Wallet</td>
                          <td>
                            <span className="status-badge paid">Paid</span>
                          </td>
                          <td>{new Date(order.created_at).toLocaleDateString('en-GB')}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

        <Pagination page={orderPage} totalPages={orderTotalPages} onPageChange={setOrderPage} />
        </section>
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

export default AdminDashboard;