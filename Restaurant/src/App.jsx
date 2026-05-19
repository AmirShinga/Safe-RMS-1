import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import Menu from './pages/Student/Menu';
import Cart from './pages/Student/Cart';
import StudentDashboard from './pages/Student/Dashboard';
import StaffDashboard from './pages/Staff/Dashboard';
import MenuManagement from './pages/Staff/MenuManagement';
import StaffOrders from './pages/Staff/Orders';
import Feedback from './pages/Student/Feedback';
import RegisterStudents from './pages/Admin/RegisterStudents';
import AdminDashboard from './pages/Admin/Dashboard';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import ChangePassword from './pages/Student/ChangePassword';
import StudentManagement from './pages/Admin/StudentManagement';
import AnalyticsDashboard from './pages/Owner/AnalyticsDashboard';
import OwnerDashboard from './pages/Owner/Dashboard';
import AdminChangePassword from './pages/Admin/ChangePassword';
import CreditWallet from './pages/Staff/CreditWallet';
import AdminFeedback from './pages/Admin/Feedback';
import OwnerFeedback from './pages/Owner/Feedback';

function App() {
  return (
    <div className="min-h-screen bg-gray-100">
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/login" element={<Login />} />
        
        {/* Student Routes */}
        <Route path="/menu" element={<Menu />} />
        <Route path="/student/cart" element={<Cart />} />
        <Route path="/student/dashboard" element={<StudentDashboard />} />
        <Route path="/student/feedback" element={<Feedback />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/student/change-password" element={<ChangePassword />} />
        
        {/* Staff Routes */}
        <Route path="/staff/dashboard" element={<StaffDashboard />} />
        <Route path="/staff/menu" element={<MenuManagement />} />
        <Route path="/staff/orders" element={<StaffOrders />} />
        <Route path="/staff/credit-wallet" element={<CreditWallet />} />
        
        {/* Owner Route */}
        <Route path="/owner/dashboard" element={<OwnerDashboard />} />
        <Route path="/owner/analytics" element={<AnalyticsDashboard />} />
        <Route path="/owner/feedback" element={<OwnerFeedback />} />
        
        {/* Admin Route */}
        <Route path="/admin/register-students" element={<RegisterStudents />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/students" element={<StudentManagement />} />
        <Route path="/admin/change-password" element={<AdminChangePassword />} />
        <Route path="/admin/feedback" element={<AdminFeedback />} />
        
        {/* Catch all unmatched routes */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default App;