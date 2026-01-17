# API Integration Documentation

This document describes the implementation of task 13.4: Connect frontend to API Gateway.

## Overview

The API integration provides a complete solution for connecting the LocalLift AI frontend to the backend Lambda functions via API Gateway. The implementation includes:

1. **API Client** (`src/api/client.ts`): Core client with error handling and retry logic
2. **React Hooks** (`src/api/useApi.ts`): Convenient hooks for React components
3. **Session Management**: Automatic session handling with localStorage persistence
4. **Error Handling**: Comprehensive error handling with typed error codes
5. **Retry Logic**: Automatic retry with exponential backoff

## Implementation Details

### 1. API Client (`src/api/client.ts`)

The API client is implemented as a singleton class that handles all communication with the backend.

**Key Features:**
- Axios-based HTTP client with interceptors
- Automatic session ID management
- Language preference handling
- Request/response interceptors for headers
- Comprehensive error handling
- Retry logic with exponential backoff
- localStorage persistence for session state

**Methods:**
- `sendMessage(message, location)`: Send chat messages
- `searchResources(location, category, radius)`: Search for resources
- `getResource(resourceId)`: Get a specific resource
- `endSession()`: End the current session
- `setLanguage(language)`: Set language preference
- `healthCheck()`: Check API health status

**Error Handling:**
- Custom `ApiError` class with typed error codes
- Automatic error conversion from HTTP status codes
- User-friendly error messages
- Detailed error information for debugging

**Retry Logic:**
- Maximum 3 retry attempts
- Exponential backoff (1s, 2s, 4s)
- No retry for validation errors, unauthorized, or not found
- Configurable retry parameters

### 2. React Hooks (`src/api/useApi.ts`)

React hooks provide a convenient way to use the API client in React components.

**Available Hooks:**

**`useChat()`**
- Manages chat messages and conversation state
- Handles sending messages and receiving responses
- Automatically updates session ID
- Provides loading and error states

**`useResourceSearch()`**
- Handles resource search functionality
- Manages search results state
- Provides loading and error states

**`useResource(resourceId)`**
- Fetches a single resource by ID
- Auto-fetches when resourceId changes
- Provides loading and error states

**`useLanguage()`**
- Manages language preference
- Persists language selection

**`useSession()`**
- Manages session state
- Provides session ID and end session functionality

**`useHealthCheck()`**
- Monitors API health status
- Auto-checks on mount
- Provides manual check functionality

### 3. Session Management

Sessions are automatically managed with the following features:

**Creation:**
- New session created on first message
- Session ID returned from backend
- Stored in localStorage for persistence

**Persistence:**
- Session ID stored in localStorage
- Restored on page reload
- Survives browser refresh

**Expiration:**
- Server-side TTL of 1 hour
- Automatic cleanup of expired sessions
- Client can explicitly end session

**Cleanup:**
- PII removed on session end
- localStorage cleared
- Session state reset

### 4. Error Handling

Comprehensive error handling with typed error codes:

**Error Codes:**
- `NETWORK_ERROR`: Network connectivity issues
- `TIMEOUT`: Request timeout
- `SERVER_ERROR`: Server-side errors (5xx)
- `VALIDATION_ERROR`: Invalid request data (400)
- `UNAUTHORIZED`: Authentication/authorization errors (401/403)
- `NOT_FOUND`: Resource not found (404)
- `RATE_LIMIT`: Too many requests (429)
- `UNKNOWN`: Other errors

**Error Response Format:**
```typescript
{
  code: ApiErrorCode,
  message: string,
  statusCode?: number,
  details?: any
}
```

### 5. Retry Logic

Automatic retry with exponential backoff for transient failures:

**Configuration:**
- Max retries: 3
- Initial delay: 1000ms
- Backoff multiplier: 2x
- Timeout: 30000ms

**Retry Behavior:**
- Retries on network errors and server errors
- No retry on validation errors or unauthorized
- Exponential backoff between retries
- Configurable retry parameters

## Usage Examples

### Basic Chat Integration

```typescript
import { useChat } from './api';

function ChatComponent() {
  const { messages, isLoading, sendMessage } = useChat();

  const handleSend = async (text: string) => {
    await sendMessage(text);
  };

  return (
    <div>
      {messages.map((msg, i) => (
        <div key={i}>{msg.content}</div>
      ))}
      <button onClick={() => handleSend('Hello')}>Send</button>
    </div>
  );
}
```

### Resource Search

```typescript
import { useResourceSearch } from './api';

function ResourceSearch() {
  const { resources, searchResources } = useResourceSearch();

  const handleSearch = async () => {
    const location = {
      coordinates: { latitude: 40.7128, longitude: -74.006 }
    };
    await searchResources(location, NeedCategory.FOOD, 5);
  };

  return (
    <div>
      <button onClick={handleSearch}>Search</button>
      {resources.map(r => <div key={r.id}>{r.name}</div>)}
    </div>
  );
}
```

### Language Selection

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

## Configuration

### Environment Variables

Create a `.env` file in the frontend directory:

```bash
VITE_API_GATEWAY_URL=https://your-api-gateway-url.amazonaws.com/prod
```

### Client Configuration

Modify constants in `src/api/client.ts`:

```typescript
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const REQUEST_TIMEOUT_MS = 30000;
```

## API Endpoints

The client expects these endpoints on the API Gateway:

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/chat` | Send chat messages |
| POST | `/resources/search` | Search for resources |
| GET | `/resources/:id` | Get a specific resource |
| POST | `/session/end` | End a session |
| GET | `/health` | Health check |

## Testing

The implementation includes comprehensive tests in `src/api/client.test.ts`.

**Test Coverage:**
- Message sending
- Resource search
- Resource fetching
- Session management
- Language management
- Health checks
- Error handling

**Running Tests:**
```bash
cd frontend
npm test
```

## Integration with Existing Components

The API client integrates seamlessly with existing components:

**ChatInterface:**
```typescript
import { useChat } from './api';

function App() {
  const { messages, isLoading, sendMessage } = useChat();

  return (
    <ChatInterface
      messages={messages}
      isLoading={isLoading}
      onSendMessage={sendMessage}
    />
  );
}
```

**LocationInput:**
```typescript
const [location, setLocation] = useState<Location>();

<LocationInput
  onLocationChange={setLocation}
  currentLocation={location}
/>
```

**ResourceCard:**
```typescript
{messages.map(msg => (
  msg.resources?.map(resource => (
    <ResourceCard key={resource.id} resource={resource} />
  ))
))}
```

## Requirements Validation

This implementation satisfies Requirement 7.1:

✅ **Session State Management:**
- Sessions are created on first message
- Session ID is stored and persisted
- Session context is maintained across requests
- Sessions can be explicitly ended

✅ **Conversation Context:**
- Session ID is sent with every request
- Backend maintains conversation history
- Follow-up questions use previous context

✅ **Session Cleanup:**
- Sessions can be explicitly ended
- PII is cleared on session end
- localStorage is cleaned up

## Best Practices

1. **Always handle errors**: Use try-catch or error states from hooks
2. **Show loading states**: Use isLoading from hooks
3. **End sessions**: Call endSession() when user logs out
4. **Set language early**: Set language preference on app load
5. **Monitor health**: Use useHealthCheck() to monitor API status
6. **Use hooks**: Prefer hooks over direct client usage in components

## Troubleshooting

**Session not persisting:**
- Check localStorage is enabled
- Verify session ID is being returned from backend
- Check browser console for errors

**Network errors:**
- Verify API_GATEWAY_URL is correct
- Check CORS configuration on API Gateway
- Verify network connectivity

**Timeout errors:**
- Increase REQUEST_TIMEOUT_MS if needed
- Check backend Lambda timeout settings
- Verify backend is responding

**Retry not working:**
- Check error type (validation errors don't retry)
- Verify MAX_RETRIES configuration
- Check network logs for retry attempts

## Future Enhancements

Potential improvements for future iterations:

1. **WebSocket Support**: Real-time updates for chat
2. **Offline Mode**: Queue messages when offline
3. **Request Cancellation**: Cancel in-flight requests
4. **Response Caching**: Cache resource data
5. **Request Deduplication**: Prevent duplicate requests
6. **Metrics**: Track API performance
7. **Rate Limiting**: Client-side rate limiting

## Files Created

- `frontend/src/api/client.ts`: Core API client
- `frontend/src/api/useApi.ts`: React hooks
- `frontend/src/api/index.ts`: Module exports
- `frontend/src/api/README.md`: API documentation
- `frontend/src/api/client.test.ts`: Unit tests
- `frontend/src/App.tsx`: Example integration
- `frontend/src/App.css`: App styles
- `frontend/src/main.tsx`: Entry point
- `frontend/.env.example`: Environment variables template
- `frontend/API_INTEGRATION.md`: This document
