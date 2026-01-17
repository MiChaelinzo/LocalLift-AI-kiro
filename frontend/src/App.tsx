// Main App component demonstrating API client integration

import React, { useState } from 'react';
import ChatInterface from './components/ChatInterface';
import { useChat, useLanguage } from './api';
import { Location } from './types';
import './App.css';

const App: React.FC = () => {
  const { messages, isLoading, error, sendMessage, endSession } = useChat();
  const { language, setLanguage } = useLanguage();
  const [currentLocation, setCurrentLocation] = useState<Location | undefined>();

  const handleSendMessage = async (message: string) => {
    try {
      await sendMessage(message, currentLocation);
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const handleLocationChange = (location: Location) => {
    setCurrentLocation(location);
  };

  const handleLanguageChange = (lang: string) => {
    setLanguage(lang);
  };

  const handleEndSession = async () => {
    await endSession();
  };

  return (
    <div className="app">
      <div className="app-header">
        <div className="language-selector">
          <label htmlFor="language">Language: </label>
          <select
            id="language"
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
          >
            <option value="en">English</option>
            <option value="es">Español</option>
          </select>
        </div>
        <button onClick={handleEndSession} className="end-session-btn">
          End Session
        </button>
      </div>

      {error && (
        <div className="error-banner">
          <p>Error: {error.message}</p>
        </div>
      )}

      <ChatInterface
        onSendMessage={handleSendMessage}
        messages={messages}
        isLoading={isLoading}
        onLocationChange={handleLocationChange}
        currentLocation={currentLocation}
      />
    </div>
  );
};

export default App;
