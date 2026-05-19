import Navbar from '../../Components/Navbar';
import FeedbackView from '../../Components/FeedbackView';

const OwnerFeedback = () => {
  return (
    <div className="owner-dashboard-wrapper">
      <Navbar />
      <div className="owner-dashboard-container">
        <header className="dashboard-header">
          <h1>Student Feedback</h1>
          <p>View feedback submitted by students</p>
        </header>
        <FeedbackView />
      </div>
    </div>
  );
};

export default OwnerFeedback;
