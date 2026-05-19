import './LoadingSkeleton.css';

const LoadingSkeleton = ({ type = 'card', count = 1 }) => {
  if (type === 'table') {
    return (
      <div className="skeleton-table">
        <div className="skeleton-row skeleton-header" />
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="skeleton-row" />
        ))}
      </div>
    );
  }

  if (type === 'card') {
    return (
      <div className="skeleton-grid">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="skeleton-card">
            <div className="skeleton-image" />
            <div className="skeleton-text" />
            <div className="skeleton-text short" />
          </div>
        ))}
      </div>
    );
  }

  if (type === 'stats') {
    return (
      <div className="skeleton-stats">
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="skeleton-stat">
            <div className="skeleton-text short" />
            <div className="skeleton-text" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="skeleton-text-block">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="skeleton-text" />
      ))}
    </div>
  );
};

export default LoadingSkeleton;
