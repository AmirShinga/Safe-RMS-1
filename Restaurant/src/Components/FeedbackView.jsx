import { useState, useEffect } from 'react';
import api from '../api/api';
import LoadingSkeleton from './LoadingSkeleton';
import Pagination from './Pagination';

const FeedbackView = () => {
  const [feedback, setFeedback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const loadFeedback = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get('/feedback', { params: { page, limit: 50 } });
        setFeedback(res.data.feedback || []);
        setTotalPages(res.data.totalPages || 1);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load feedback');
      } finally {
        setLoading(false);
      }
    };
    loadFeedback();
  }, [page]);

  if (loading) return <LoadingSkeleton type="table" count={5} />;

  return (
    <section className="admin-section">
      <h2>Student Feedback</h2>

      {error && <p className="error-message">{error}</p>}

      {feedback.length === 0 ? (
        <p className="no-data">No feedback submitted yet</p>
      ) : (
        <div className="table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Matric</th>
                <th>Rating</th>
                <th>Comment</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {feedback.map(item => (
                <tr key={item.id}>
                  <td>{item.student_name}</td>
                  <td>{item.matric || '-'}</td>
                  <td>
                    <span className="star-rating">
                      {'★'.repeat(item.rating)}{'☆'.repeat(5 - item.rating)}
                    </span>
                  </td>
                  <td>{item.comment || '—'}</td>
                  <td>
                    {new Date(item.created_at).toLocaleDateString('en-GB')}
                    <br />
                    <small>
                      {new Date(item.created_at).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
    </section>
  );
};

export default FeedbackView;
