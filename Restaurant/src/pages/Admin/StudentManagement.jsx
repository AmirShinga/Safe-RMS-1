import { useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import './StudentManagement.css';
import api from '../../api/api';
import CustomModal from '../../components/CustomModal';
import { useCustomAlert } from '../../hooks/useCustomAlert';
import LoadingSkeleton from '../../components/LoadingSkeleton';

const StudentManagement = () => {
  const { modalState, showAlert, showConfirm, closeModal } = useCustomAlert();
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingStudent, setEditingStudent] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', email: '' });

  useEffect(() => {
    const loadStudents = async () => {
      try {
        const res = await api.get('/admin/students');
        setStudents(res.data);
        setFilteredStudents(res.data);
      } catch (err) {
        showAlert('Failed to load students', 'Error');
      } finally {
        setLoading(false);
      }
    };

    loadStudents();
  }, []);

  useEffect(() => {
    const filtered = students.filter(student => 
      student.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (student.matric && student.matric.toLowerCase().includes(searchTerm.toLowerCase()))
    );
    setFilteredStudents(filtered);
  }, [searchTerm, students]);

  const handleEdit = (student) => {
    setEditingStudent(student);
    setEditForm({
      name: student.name,
      email: student.email || ''
    });
  };

  const handleSaveEdit = async () => {
    try {
      await api.patch(`/admin/student/${editingStudent.id}`, editForm);
      showAlert('Student updated successfully', 'Success');
      setStudents(students.map(s => s.id === editingStudent.id ? { ...s, ...editForm } : s));
      setEditingStudent(null);
    } catch (err) {
      showAlert(err.response?.data?.message || 'Update failed', 'Error');
    }
  };

  const handleResetPassword = async (id) => {
    const newPassword = prompt('Enter new password for student:');
    if (!newPassword || newPassword.length < 6) {
      showAlert('Password must be at least 6 characters', 'Error');
      return;
    }

    showConfirm('Reset this student\'s password?', async () => {
      try {
        await api.patch(`/admin/user/${id}/password`, { password: newPassword });
        showAlert('Password reset successfully', 'Success');
      } catch (err) {
        showAlert(err.response?.data?.message || 'Reset failed', 'Error');
      }
    }, 'Confirm Reset Password');
  };

  const handleDelete = async (id, name) => {
    showConfirm(`Delete student "${name}" permanently? This cannot be undone.`, async () => {
      try {
        await api.delete(`/admin/student/${id}`);
        showAlert('Student deleted successfully', 'Success');
        setStudents(students.filter(s => s.id !== id));
      } catch (err) {
        showAlert(err.response?.data?.message || 'Delete failed', 'Error');
      }
    }, 'Confirm Delete');
  };

  if (loading) {
    return (
      <div className="student-management-wrapper">
        <Navbar />
        <div className="student-management-container">
          <LoadingSkeleton type="table" count={8} />
        </div>
      </div>
    );
  }

  return (
    <div className="student-management-wrapper">
      <Navbar />
      <div className="student-management-container">
        <h1>Student Management</h1>
        <p>View, search, edit, and manage all registered students</p>

        <div className="search-bar">
          <input
            type="text"
            placeholder="Search by name or matric number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="table-container">
          <table className="students-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Matric Number</th>
                <th>Email</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.length === 0 ? (
                <tr>
                    <td colSpan="4" className="no-data">
                    {searchTerm ? 'No students found' : 'No students registered yet'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map(student => (
                  <tr key={student.id}>
                    <td>{student.name}</td>
                    <td>{student.matric || '-'}</td>
                    <td>{student.email || '-'}</td>
                    <td className="actions">
                      <button onClick={() => handleEdit(student)} className="action-btn edit">
                        Edit
                      </button>
                      <button onClick={() => handleResetPassword(student.id)} className="action-btn reset">
                        Reset Password
                      </button>
                      <button onClick={() => handleDelete(student.id, student.name)} className="action-btn delete">
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Edit Modal */}
        {editingStudent && (
          <div className="modal-overlay">
            <div className="modal">
              <h2>Edit Student</h2>
              <div className="input-group">
                <label>Name</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </div>
              <div className="input-group">
                <label>Email</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                />
              </div>
              <div className="modal-actions">
                <button onClick={handleSaveEdit} className="orange-btn">
                  Save Changes
                </button>
                <button onClick={() => setEditingStudent(null)} className="cancel-btn">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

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
    </div>
  );
};

export default StudentManagement;