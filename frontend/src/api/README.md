# LocalLift AI Frontend API Client

This module provides a comprehensive API client for communicating with the LocalLift AI backend Lambda functions via API Gateway.

## Features

- **Automatic Session Management**: Handles session IDs automatically with localStorage persistence
- **Error Handling**: Comprehensive error handling with typed error codes
- **Retry Logic**: Automatic retry with exponential backoff for transient failures
- **Language Support**: Built-in language preference management
- **React Hooks**: Convenient hooks for React component integration
- **TypeScript**: Full TypeScript support with type safety

## Setup

1. Create a `.env` file in the frontend directory:

```bash
VITE_API_GATEWAY_URL=https://your-api-gateway-url.amazonaws.com/prod
```

2. Import the API client or hooks in your components:

```typescript
import { apiClient, useChat } from './api';
```

## API Client Usage

### Direct Client Usage

```typescript
import { apiClient, ApiError } from './api';

// Send a chat message
try {
  const response = await apiClient.sendMessage('I need help finding food', location);
  console.log('Response:', response.message);
  console.log('Resources:', response.resources);
} catch (error) {
  if (error instanceof ApiError) {
    console.error('API Error:', error.code, error.message);
  }
}

// Search for resources
const resources = await apiClient.searchResources(
  location,
  NeedCategory.FOOD,
  10 // radius in miles
);

// Get a specific resource
const resource = await apiClient.getResource('resource-id');

// End session
await apiClient.endSession();

// Set language preference
apiClient.setLanguage('es');
```

## React Hooks

### useChat Hook

Manages chat messages, session, and communication with the backend.

```typescript
import { useChat } from './api';

function ChatComponent() {
  const { messages, isLoading, error, sendMessage, endSession } = useChat();

  const handleSend = async (text: string) => {
    await sendMessage(text, userLocation);
  };

  return (
    <div>
      {messages.map((msg, i) => (
        <div key={i}>
          <strong>{msg.role}:</strong> {msg.content}
        </div>
      ))}
      {isLoading && <p>Loading...</p>}
      {error && <p>Error: {error.message}</p>}
    </div>
  );
}
```

### useResourceSearch Hook

Handles resource searching functionality.

```typescript
import { useResourceSearch } from './api';

function ResourceSearch() {
  const { resources, isLoading, searchResources } = useResourceSearch();

  const handleSearch = async () => {
    await searchResources(location, NeedCategory.HOUSING, 5);
  };

  return (
    <div>
      <button onClick={handleSearch}>Search</button>
      {resources.map(resource => (
        <div key={resource.id}>{resource.name}</div>
      ))}
    </div>
  );
}
```

### useLanguage Hook

Manages language preferences.

```typescript
import { useLanguage } from './api';

function LanguageSelector() {
  const { language, setLanguage } = useLanguage();

  return (
    <select value={language} onChange={(e) => setLanguage(e.target.value)}>
      <option value="en">English</option>
      <option value="es">Español</option>
    </select>
  );
}
```

### useSession Hook

Manages session state.

```typescript
import { useSession } from './api';

function SessionManager() {
  const { sessionId, endSession } = useSession();

  return (
    <div>
      <p>Session: {sessionId || 'No active session'}</p>
      <button onClick={endSession}>End Session</button>
    </div>
  );
}
```

### useHealthCheck Hook

Monitors API health status.

```typescript
import { useHealthCheck } from './api';

function HealthStatus() {
  const { isHealthy, isChecking, checkHealth } = useHealthCheck();

  return (
    <div>
      Status: {isHealthy ? '✓ Healthy' : '✗ Unhealthy'}
      <button onClick={checkHealth}>Check Again</button>
    </div>
  );
}
```

## Error Handling

The API client provides typed error codes for better error handling:

```typescript
import { ApiError, ApiErrorCode } from './api';

try {
  await apiClient.sendMessage('Hello');
} catch (error) {
  if (error instanceof ApiError) {
    switch (error.code) {
      case ApiErrorCode.NETWORK_ERROR:
        // Handle network errors
        break;
      case ApiErrorCode.TIMEOUT:
        // Handle timeouts
        break;
      case ApiErrorCode.VALIDATION_ERROR:
        // Handle validation errors
        break;
      case ApiErrorCode.SERVER_ERROR:
        // Handle server errors
        break;
      default:
        // Handle other errors
    }
  }
}
```

## Session Management

Sessions are automatically managed:

- **Creation**: A new session is created on the first message
- **Persistence**: Session ID is stored in localStorage
- **Restoration**: Session is restored on page reload
- **Expiration**: Sessions expire after 1 hour of inactivity (server-side)
- **Cleanup**: Call `endSession()` to explicitly end a session

## Retry Logic

The client automatically retries failed requests with exponential backoff:

- **Max Retries**: 3 attempts
- **Initial Delay**: 1 second
- **Backoff**: Exponential (1s, 2s, 4s)
- **No Retry**: Validation errors, unauthorized, not found

## Configuration

### Environment Variables

- `VITE_API_GATEWAY_URL`: API Gateway base URL (required)

### Client Configuration

You can modify these constants in `client.ts`:

- `MAX_RETRIES`: Maximum retry attempts (default: 3)
- `RETRY_DELAY_MS`: Initial retry delay (default: 1000ms)
- `REQUEST_TIMEOUT_MS`: Request timeout (default: 30000ms)

## API Endpoints

The client expects these endpoints on the API Gateway:

- `POST /chat`: Send chat messages
- `POST /resources/search`: Search for resources
- `GET /resources/:id`: Get a specific resource
- `POST /session/end`: End a session
- `GET /health`: Health check

## TypeScript Types

All request and response types are fully typed. Import from the types module:

```typescript
import {
  ChatResponse,
  Resource,
  Location,
  NeedCategory,
} from '../types';
```

## Testing

The API client can be tested by mocking axios:

```typescript
import axios from 'axios';
import { apiClient } from './client';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

test('sends message', async () => {
  mockedAxios.create.mockReturnThis();
  mockedAxios.post.mockResolvedValue({
    data: {
      success: true,
      data: { message: 'Hello', sessionId: '123' }
    }
  });

  const response = await apiClient.sendMessage('Hi');
  expect(response.message).toBe('Hello');
});
```

## Best Practices

1. **Use Hooks**: Prefer React hooks over direct client usage in components
2. **Error Handling**: Always handle errors from API calls
3. **Loading States**: Show loading indicators during API calls
4. **Session Management**: End sessions when users log out or close the app
5. **Language Preference**: Set language preference early in the app lifecycle
6. **Health Checks**: Monitor API health for better UX

## Example: Complete Chat Component

```typescript
import React, { useState } from 'react';
import { useChat, useLanguage } from './api';
import { Location } from '../types';

function ChatApp() {
  const { messages, isLoading, error, sendMessage, endSession } = useChat();
  const { language, setLanguage } = useLanguage();
  const [input, setInput] = useState('');
  const [location, setLocation] = useState<Location>();

  const handleSend = async () => {
    if (input.trim()) {
      await sendMessage(input, location);
      setInput('');
    }
  };

  return (
    <div>
      <select value={language} onChange={(e) => setLanguage(e.target.value)}>
        <option value="en">English</option>
        <option value="es">Español</option>
      </select>

      <div className="messages">
        {messages.map((msg, i) => (
          <div key={i} className={msg.role}>
            {msg.content}
            {msg.resources && (
              <div>
                {msg.resources.map(r => (
                  <div key={r.id}>{r.name}</div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {error && <div className="error">{error.message}</div>}

      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        disabled={isLoading}
      />
      <button onClick={handleSend} disabled={isLoading}>
        Send
      </button>
      <button onClick={endSession}>End Session</button>
    </div>
  );
}
```
