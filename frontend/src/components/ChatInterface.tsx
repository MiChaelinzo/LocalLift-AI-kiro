import React, { useState, useRef, useEffect } from 'react';
import { Message, Location } from '../types';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import LoadingIndicator from './LoadingIndicator';
import LocationInput from './LocationInput';
import '../styles/ChatInterface.css';

interface ChatInterfaceProps {
  onSendMessage: (message: string) => Promise<void>;
  messages: Message[];
  isLoading: boolean;
  onLocationChange?: (location: Location) => void;
  currentLocation?: Location;
}

const ChatInterface: React.FC<ChatInterfaceProps> = ({
  onSendMessage,
  messages,
  isLoading,
  onLocationChange,
  currentLocation,
}) => {
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (inputValue.trim() && !isLoading) {
      const message = inputValue.trim();
      setInputValue('');
      await onSendMessage(message);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleLocationChange = (location: Location) => {
    if (onLocationChange) {
      onLocationChange(location);
    }
  };

  return (
    <div className="chat-interface">
      <div className="chat-header">
        <h1>LocalLift AI</h1>
        <p>Your community resource assistant</p>
      </div>

      {onLocationChange && (
        <LocationInput
          onLocationChange={handleLocationChange}
          currentLocation={currentLocation}
        />
      )}

      <div className="chat-messages">
        <MessageList messages={messages} />
        {isLoading && <LoadingIndicator />}
        <div ref={messagesEndRef} />
      </div>

      <MessageInput
        value={inputValue}
        onChange={setInputValue}
        onSend={handleSend}
        onKeyPress={handleKeyPress}
        disabled={isLoading}
      />
    </div>
  );
};

export default ChatInterface;
