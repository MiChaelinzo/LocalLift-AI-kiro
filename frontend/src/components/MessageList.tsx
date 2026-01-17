import React from 'react';
import { Message } from '../types';
import MessageBubble from './MessageBubble';
import '../styles/MessageList.css';

interface MessageListProps {
  messages: Message[];
}

const MessageList: React.FC<MessageListProps> = ({ messages }) => {
  if (messages.length === 0) {
    return (
      <div className="message-list-empty">
        <p>Hello! I'm here to help you find community resources.</p>
        <p>Tell me what you need - food, housing, healthcare, or other assistance.</p>
      </div>
    );
  }

  return (
    <div className="message-list">
      {messages.map((message, index) => (
        <MessageBubble key={index} message={message} />
      ))}
    </div>
  );
};

export default MessageList;
