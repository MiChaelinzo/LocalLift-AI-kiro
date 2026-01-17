import React from 'react';
import '../styles/LoadingIndicator.css';

const LoadingIndicator: React.FC = () => {
  return (
    <div className="loading-indicator">
      <div className="loading-dots">
        <span></span>
        <span></span>
        <span></span>
      </div>
      <p>Thinking...</p>
    </div>
  );
};

export default LoadingIndicator;
