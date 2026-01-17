import React from 'react';
import { Message } from '../types';
import ResourceCard from './ResourceCard';
import '../styles/MessageBubble.css';

interface MessageBubbleProps {
  message: Message;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message }) => {
  const isUser = message.role === 'user';
  const timestamp = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className={`message-bubble ${isUser ? 'user' : 'assistant'}`}>
      <div className="message-header">
        <span className="message-role">{isUser ? 'You' : 'LocalLift AI'}</span>
        <span className="message-timestamp">{timestamp}</span>
      </div>
      <div className="message-content">
        <p>{message.content}</p>
      </div>
      {message.resources && message.resources.length > 0 && (
        <div className="message-resources">
          {message.resources.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      )}
    </div>
  );
};

export default MessageBubble;
