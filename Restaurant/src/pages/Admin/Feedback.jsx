import Navbar from '../../Components/Navbar';
import FeedbackView from '../../Components/FeedbackView';

const AdminFeedback = () => {
  return (
    <div className="admin-dashboard-wrapper">
      <Navbar />
      <div className="admin-dashboard-container">
        <header className="admin-header">
          <h1>Student Feedback</h1>
          <p>View feedback submitted by students</p>
        </header>
        <FeedbackView />
      </div>
    </div>
  );
};

export default AdminFeedback;
