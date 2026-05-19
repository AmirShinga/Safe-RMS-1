import { useState } from 'react';
import Navbar from '../../components/Navbar';
import './Feedback.css';
import { useNavigate } from 'react-router-dom';
import api from '../../api/api';
import { useUser } from '../../context/UserContext';
import CustomModal from '../../components/CustomModal';
import { useCustomAlert } from '../../hooks/useCustomAlert';

const Feedback = () => {
  const { modalState, showAlert, closeModal } = useCustomAlert();
  const { currentUser } = useUser();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating === 0) {
      showAlert('Please select a rating');
      return;
    }

    setLoading(true);

    try {
      await api.post('/feedback', { rating, comment: comment.trim() || null });
      showAlert('Thank you for your feedback!');
      navigate('/student/dashboard');
    } catch (err) {
      showAlert(err.response?.data?.message || 'Submission failed', 'Error');
    } finally {
      setLoading(false);
    }
  };

  if (!currentUser) {
    return <p>Please log in</p>;
  }

  return (
    <div className="feedback-wrapper">
      <Navbar />
      <div className="feedback-container">
        <div className="feedback-card">
          <h1>Feedback from {currentUser.name}</h1>
          <p>Help us improve the restaurant service</p>

          {/* Rest of form same as before */}
          <form onSubmit={handleSubmit}>
            <div className="rating-section">
              <label>How was your experience?</label>
              <div className="stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <span
                    key={star}
                    className={`star ${star <= rating ? 'filled' : ''}`}
                    onClick={() => setRating(star)}
                  >
                    ★
                  </span>
                ))}
              </div>
            </div>

            <div className="comment-section">
              <label>Comments</label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows="6"
              />
            </div>

            <div className="feedback-buttons">
              <button type="submit" className="orange-btn" disabled={loading}>
                {loading ? 'Submitting...' : 'Submit'}
              </button>
              <button type="button" onClick={() => navigate('/student/dashboard')} className="cancel-btn">
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>

      <CustomModal
        isOpen={modalState.isOpen}
        onClose={closeModal}
        title={modalState.title}
        message={modalState.message}
        type={modalState.type}
        onConfirm={modalState.onConfirm}
      />
    </div>
  );
};

export default Feedback;