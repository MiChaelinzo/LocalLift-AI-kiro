# Design Document: LocalLift AI

## Overview

LocalLift AI is a serverless, conversational AI application built on AWS that helps people in crisis quickly find and access community resources. The system uses Amazon Bedrock for natural language understanding, DynamoDB for resource storage, and Amazon Location Service for proximity-based matching. The architecture follows a stateless, event-driven design optimized for the AWS Free Tier.

The application consists of three main layers:
1. **Conversation Layer**: Handles user interactions via a chat interface
2. **Business Logic Layer**: Processes requests, matches resources, and manages state
3. **Data Layer**: Stores and retrieves resource listings and location data

## Architecture

### High-Level Architecture

```
┌─────────────────┐
│   Web Client    │
│  (S3/CloudFront)│
└────────┬────────┘
         │ HTTPS
         ▼
┌─────────────────┐
│  API Gateway    │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────────────────┐
│         Lambda Functions                │
│  ┌──────────────┐  ┌─────────────────┐ │
│  │ Chat Handler │  │ Resource Search │ │
│  └──────────────┘  └─────────────────┘ │
│  ┌──────────────┐  ┌─────────────────┐ │
│  │ Partner API  │  │ Location Lookup │ │
│  └──────────────┘  └─────────────────┘ │
└───────┬─────────────────────┬───────────┘
        │                     │
        ▼                     ▼
┌──────────────┐      ┌──────────────────┐
│   DynamoDB   │      │ Amazon Location  │
│  (Resources) │      │     Service      │
└──────────────┘      └──────────────────┘
        │
        ▼
┌──────────────┐
│Amazon Bedrock│
│     (LLM)    │
└──────────────┘
```

### Component Responsibilities

**Web Client (Frontend)**:
- Provides chat interface for user interactions
- Displays resource listings and details
- Handles user location input or browser geolocation
- Static files hosted on S3, served via CloudFront

**API Gateway**:
- Routes HTTP requests to appropriate Lambda functions
- Handles CORS and authentication
- Provides REST endpoints for chat and resource operations

**Lambda Functions**:
- **Chat Handler**: Processes user messages, calls Bedrock, manages conversation flow
- **Resource Search**: Queries DynamoDB and Location Service for nearby resources
- **Partner API**: Handles CRUD operations for resource listings
- **Location Lookup**: Converts addresses to coordinates using Amazon Location Service

**DynamoDB**:
- Stores resource listings with GSI for category-based queries
- Maintains session state for active conversations
- Stores partner organization information

**Amazon Bedrock**:
- Provides LLM capabilities for natural language understanding
- Generates conversational responses
- Extracts structured information from user messages

**Amazon Location Service**:
- Geocodes addresses to latitude/longitude
- Calculates distances between user and resources
- Provides map data for frontend display

## Components and Interfaces

### 1. Conversation Engine

**Purpose**: Interprets user input, maintains conversation context, and generates appropriate responses.

**Key Functions**:
```typescript
interface ConversationEngine {
  processMessage(sessionId: string, message: string): Promise<ConversationResponse>
  extractIntent(message: string): Promise<UserIntent>
  generateResponse(intent: UserIntent, context: SessionContext): Promise<string>
  askClarifyingQuestion(missingInfo: string[]): string
}

interface UserIntent {
  needCategory: NeedCategory
  location?: Location
  additionalInfo: Record<string, any>
  confidence: number
}

interface ConversationResponse {
  message: string
  resources?: Resource[]
  needsMoreInfo: boolean
  suggestedActions?: Action[]
}
```

**Implementation Details**:
- Uses Amazon Bedrock with Claude or similar model
- Maintains conversation history in session context
- Implements prompt engineering for structured extraction
- Falls back to clarifying questions when confidence is low

### 2. Resource Matcher

**Purpose**: Finds and ranks resources based on user needs and location.

**Key Functions**:
```typescript
interface ResourceMatcher {
  findNearbyResources(
    location: Location,
    category: NeedCategory,
    radiusMiles: number
  ): Promise<Resource[]>
  
  rankByDistance(resources: Resource[], userLocation: Location): Resource[]
  
  filterByEligibility(
    resources: Resource[],
    userProfile: UserProfile
  ): Resource[]
  
  expandSearchRadius(
    location: Location,
    category: NeedCategory,
    currentRadius: number
  ): Promise<Resource[]>
}

interface Resource {
  id: string
  name: string
  category: NeedCategory
  address: Address
  coordinates: Coordinates
  hours: OperatingHours
  contact: ContactInfo
  eligibility: EligibilityRequirements
  services: string[]
  languages: string[]
}
```

**Implementation Details**:
- Queries DynamoDB with category filter
- Uses Amazon Location Service for distance calculations
- Implements tiered search (5mi → 10mi → 25mi)
- Caches location lookups to reduce API calls

### 3. Location Service Adapter

**Purpose**: Abstracts Amazon Location Service for geocoding and distance calculations.

**Key Functions**:
```typescript
interface LocationServiceAdapter {
  geocodeAddress(address: string): Promise<Coordinates>
  reverseGeocode(coordinates: Coordinates): Promise<Address>
  calculateDistance(point1: Coordinates, point2: Coordinates): number
  findWithinRadius(center: Coordinates, radiusMiles: number, points: Coordinates[]): Coordinates[]
}

interface Coordinates {
  latitude: number
  longitude: number
}

interface Address {
  street: string
  city: string
  state: string
  zipCode: string
  country: string
}
```

**Implementation Details**:
- Uses Amazon Location Service Place Index for geocoding
- Implements Haversine formula for distance calculations
- Caches geocoding results in DynamoDB with TTL
- Handles geocoding failures gracefully

### 4. Session Manager

**Purpose**: Maintains conversation state and user context across interactions.

**Key Functions**:
```typescript
interface SessionManager {
  createSession(): Promise<string>
  getSession(sessionId: string): Promise<SessionContext | null>
  updateSession(sessionId: string, updates: Partial<SessionContext>): Promise<void>
  endSession(sessionId: string): Promise<void>
}

interface SessionContext {
  sessionId: string
  conversationHistory: Message[]
  userLocation?: Location
  currentIntent?: UserIntent
  lastActivity: Date
  language: string
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  timestamp: Date
}
```

**Implementation Details**:
- Stores session data in DynamoDB with 1-hour TTL
- Automatically expires inactive sessions
- Clears PII on session end
- Implements session recovery for connection issues

### 5. Resource Repository

**Purpose**: Manages CRUD operations for resource listings in DynamoDB.

**Key Functions**:
```typescript
interface ResourceRepository {
  createResource(resource: Resource): Promise<string>
  updateResource(id: string, updates: Partial<Resource>): Promise<void>
  deleteResource(id: string): Promise<void>
  getResource(id: string): Promise<Resource | null>
  queryByCategory(category: NeedCategory): Promise<Resource[]>
  queryByLocation(coordinates: Coordinates, radiusMiles: number): Promise<Resource[]>
}
```

**Implementation Details**:
- Uses DynamoDB with partition key on resource ID
- GSI on category for efficient category queries
- Stores coordinates for geospatial queries
- Implements optimistic locking for concurrent updates

### 6. Partner Portal API

**Purpose**: Provides authenticated endpoints for partner organizations to manage resources.

**Key Functions**:
```typescript
interface PartnerPortalAPI {
  authenticatePartner(credentials: Credentials): Promise<AuthToken>
  listPartnerResources(partnerId: string): Promise<Resource[]>
  createResource(partnerId: string, resource: ResourceInput): Promise<string>
  updateResource(partnerId: string, resourceId: string, updates: Partial<ResourceInput>): Promise<void>
  deleteResource(partnerId: string, resourceId: string): Promise<void>
}

interface ResourceInput {
  name: string
  category: NeedCategory
  address: Address
  hours: OperatingHours
  contact: ContactInfo
  eligibility?: EligibilityRequirements
  services: string[]
  languages: string[]
}
```

**Implementation Details**:
- Uses API Gateway with IAM or Cognito authentication
- Validates partner ownership before modifications
- Automatically geocodes addresses on resource creation
- Sends notifications on resource updates

## Data Models

### DynamoDB Tables

**Resources Table**:
```typescript
{
  PK: "RESOURCE#<resourceId>",
  SK: "METADATA",
  id: string,
  name: string,
  category: "FOOD" | "HOUSING" | "MENTAL_HEALTH" | "HEALTHCARE" | "EMPLOYMENT",
  address: {
    street: string,
    city: string,
    state: string,
    zipCode: string
  },
  coordinates: {
    latitude: number,
    longitude: number
  },
  hours: {
    monday: { open: string, close: string },
    // ... other days
  },
  contact: {
    phone: string,
    email?: string,
    website?: string
  },
  eligibility: {
    requirements: string[],
    restrictions: string[]
  },
  services: string[],
  languages: string[],
  partnerId: string,
  createdAt: string,
  updatedAt: string
}

// GSI: CategoryIndex
{
  GSI1PK: "CATEGORY#<category>",
  GSI1SK: "RESOURCE#<resourceId>"
}
```

**Sessions Table**:
```typescript
{
  PK: "SESSION#<sessionId>",
  SK: "CONTEXT",
  sessionId: string,
  conversationHistory: Array<{
    role: "user" | "assistant",
    content: string,
    timestamp: string
  }>,
  userLocation?: {
    latitude: number,
    longitude: number,
    address?: string
  },
  currentIntent?: {
    needCategory: string,
    confidence: number
  },
  language: string,
  lastActivity: string,
  ttl: number  // Unix timestamp for auto-expiration
}
```

**Partners Table**:
```typescript
{
  PK: "PARTNER#<partnerId>",
  SK: "PROFILE",
  partnerId: string,
  organizationName: string,
  contactEmail: string,
  apiKey: string,  // Hashed
  resourceIds: string[],
  createdAt: string,
  isActive: boolean
}
```

### Enums and Constants

```typescript
enum NeedCategory {
  FOOD = "FOOD",
  HOUSING = "HOUSING",
  MENTAL_HEALTH = "MENTAL_HEALTH",
  HEALTHCARE = "HEALTHCARE",
  EMPLOYMENT = "EMPLOYMENT"
}

const SEARCH_RADII = [5, 10, 25]; // miles
const SESSION_TTL_HOURS = 1;
const MAX_CONVERSATION_HISTORY = 20;
const DEFAULT_LANGUAGE = "en";
const SUPPORTED_LANGUAGES = ["en", "es"];
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Intent Extraction Completeness

*For any* user message describing a need, the Conversation Engine should extract a structured UserIntent containing at minimum a need category, and optionally location and additional context.

**Validates: Requirements 1.1**

### Property 2: Clarification on Ambiguity

*For any* user message that lacks required information (location or clear need category), the system should generate a clarifying question before attempting resource search.

**Validates: Requirements 1.2, 1.4**

### Property 3: Location Storage Round-Trip

*For any* valid location provided by a user, storing it in the session and then retrieving the session should return the same location data.

**Validates: Requirements 1.3**

### Property 4: Category Recognition Coverage

*For any* message containing keywords related to food, housing, mental health, healthcare, or employment, the system should correctly classify it into the appropriate need category.

**Validates: Requirements 1.5**

### Property 5: Search Radius Constraint

*For any* resource search with a specified radius, all returned resources should be within that distance from the user's location.

**Validates: Requirements 2.1**

### Property 6: Distance-Based Ordering

*For any* list of search results, each resource should be at a distance less than or equal to the next resource in the list (monotonically non-decreasing order).

**Validates: Requirements 2.2**

### Property 7: Resource Display Completeness

*For any* resource displayed to a user, the output should contain name, address, distance, hours of operation, contact information, and eligibility requirements (if any).

**Validates: Requirements 2.3, 3.1, 4.2**

### Property 8: Category Filtering Correctness

*For any* search filtered by a specific need category, all returned resources should have that category, and no resources of other categories should be included.

**Validates: Requirements 2.4**

### Property 9: Search Radius Expansion

*For any* search that returns zero results at radius R, expanding to radius R+5 miles should either return results or continue expanding up to the maximum radius.

**Validates: Requirements 2.5**

### Property 10: No-Restriction Indication

*For any* resource that has an empty or null eligibility requirements field, the display should explicitly indicate "No eligibility restrictions" or equivalent.

**Validates: Requirements 3.4**

### Property 11: Guidance Presence

*For any* resource selected by a user, the system should provide at least one actionable next step in the response.

**Validates: Requirements 4.1**

### Property 12: Appointment Information Conditional Display

*For any* resource that requires appointments (indicated by a requiresAppointment flag), the display should include scheduling information.

**Validates: Requirements 4.3**

### Property 13: Resource Persistence Round-Trip

*For any* valid resource created in the system, immediately querying for that resource by ID should return an equivalent resource object.

**Validates: Requirements 5.1**

### Property 14: Partner Authorization Enforcement

*For any* partner attempting to update a resource, the operation should succeed if and only if the partner ID matches the resource's owner.

**Validates: Requirements 5.2**

### Property 15: Update Visibility Consistency

*For any* resource that is updated, a subsequent search that would have included the old version should immediately reflect the updated values.

**Validates: Requirements 5.3**

### Property 16: Required Field Validation

*For any* resource creation or update request, if any of the required fields (name, address, category, contact) are missing or empty, the operation should fail with a validation error.

**Validates: Requirements 5.4**

### Property 17: Language Response Consistency

*For any* user session with a specified language preference, all system-generated messages should be in that language.

**Validates: Requirements 6.2**

### Property 18: Session State Persistence

*For any* session, adding information to the context and then retrieving the session should return the updated context, and this should hold across multiple updates within the session lifetime.

**Validates: Requirements 7.1, 7.3**

### Property 19: Context-Aware Responses

*For any* follow-up question in a session with existing conversation history, the system's response should reference or build upon information from previous messages.

**Validates: Requirements 7.2**

### Property 20: Session Cleanup on End

*For any* session that is ended, querying for that session should return null or empty, and any PII stored in the session should be deleted.

**Validates: Requirements 7.4, 10.1, 10.4**

### Property 21: AWS Service Error Handling

*For any* AWS service call that fails (simulated or actual), the system should return a user-friendly error message rather than crashing or exposing internal error details.

**Validates: Requirements 8.6**

## Error Handling

### Error Categories

**User Input Errors**:
- Invalid or unparseable location
- Unrecognized need category
- Missing required information

**System Errors**:
- AWS service failures (Bedrock, DynamoDB, Location Service)
- Network timeouts
- Rate limiting

**Data Errors**:
- Resource not found
- Invalid resource data
- Geocoding failures

### Error Handling Strategy

**Graceful Degradation**:
- If Bedrock is unavailable, fall back to keyword-based intent extraction
- If Location Service fails, allow manual coordinate entry
- If no resources found, provide alternative suggestions

**User-Friendly Messages**:
- Never expose stack traces or internal error codes
- Provide actionable guidance ("Try a different location" vs "Error 500")
- Log detailed errors server-side for debugging

**Retry Logic**:
- Implement exponential backoff for transient AWS failures
- Maximum 3 retry attempts for API calls
- Circuit breaker pattern for repeated failures

**Validation**:
- Validate all user inputs before processing
- Sanitize inputs to prevent injection attacks
- Return specific validation errors (e.g., "ZIP code must be 5 digits")

### Error Response Format

```typescript
interface ErrorResponse {
  success: false
  error: {
    code: string  // e.g., "LOCATION_NOT_FOUND"
    message: string  // User-friendly message
    details?: any  // Optional additional context
  }
}
```

## Testing Strategy

### Dual Testing Approach

LocalLift AI will use both unit tests and property-based tests to ensure comprehensive coverage:

**Unit Tests**:
- Test specific examples of user inputs and expected outputs
- Verify edge cases (empty strings, null values, boundary conditions)
- Test error handling for specific failure scenarios
- Validate integration points between components
- Test specific language translations

**Property-Based Tests**:
- Verify universal properties hold across randomly generated inputs
- Test that invariants are maintained (e.g., distance ordering, category filtering)
- Validate round-trip properties (store/retrieve, encode/decode)
- Ensure state management properties hold across many operations
- Generate diverse user messages to test intent extraction

### Property-Based Testing Configuration

**Framework**: We will use **fast-check** for TypeScript/JavaScript property-based testing.

**Configuration**:
- Minimum 100 iterations per property test
- Each test tagged with format: **Feature: locallift-ai, Property N: [property description]**
- Custom generators for domain objects (Resources, Locations, UserIntents)
- Shrinking enabled to find minimal failing examples

**Example Test Structure**:
```typescript
// Feature: locallift-ai, Property 6: Distance-Based Ordering
test('search results are ordered by distance', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        userLocation: locationGenerator(),
        resources: fc.array(resourceGenerator(), { minLength: 2 })
      }),
      async ({ userLocation, resources }) => {
        const results = await resourceMatcher.findNearbyResources(
          userLocation,
          NeedCategory.FOOD,
          10
        );
        
        for (let i = 0; i < results.length - 1; i++) {
          const dist1 = calculateDistance(userLocation, results[i].coordinates);
          const dist2 = calculateDistance(userLocation, results[i + 1].coordinates);
          expect(dist1).toBeLessThanOrEqual(dist2);
        }
      }
    ),
    { numRuns: 100 }
  );
});
```

### Test Coverage Goals

- **Unit Test Coverage**: Minimum 80% line coverage for business logic
- **Property Test Coverage**: All 21 correctness properties implemented
- **Integration Tests**: End-to-end flows for each user story
- **Edge Case Tests**: Specific tests for boundary conditions identified during development

### Testing Priorities

1. **Critical Path**: Intent extraction, resource search, distance calculations
2. **Data Integrity**: Resource CRUD operations, session management
3. **Security**: Input validation, PII cleanup, authorization
4. **User Experience**: Error messages, response times, language support

### Mocking Strategy

- Mock AWS services (Bedrock, DynamoDB, Location Service) for unit tests
- Use local DynamoDB for integration tests
- Create test fixtures for common resource data
- Avoid mocking in property tests where possible to test real logic

## Implementation Notes

### AWS Free Tier Considerations

**Lambda**:
- Keep functions small and focused (< 10MB)
- Use environment variables for configuration
- Implement cold start optimization (lazy loading)

**DynamoDB**:
- Use on-demand billing for unpredictable traffic
- Implement efficient query patterns with GSIs
- Set TTL on session data to auto-expire

**Bedrock**:
- Cache common responses to reduce API calls
- Use streaming responses for better UX
- Implement prompt optimization to reduce token usage

**Location Service**:
- Cache geocoding results with 24-hour TTL
- Batch location lookups when possible
- Use client-side geolocation API first

### Performance Optimization

- Implement CloudFront caching for static assets
- Use DynamoDB DAX for read-heavy workloads (if needed)
- Compress API responses
- Lazy load non-critical resources

### Security Best Practices

- Use API Gateway request validation
- Implement rate limiting per IP
- Enable CloudWatch logging for audit trail
- Use IAM roles with least privilege
- Encrypt sensitive data at rest in DynamoDB

### Scalability Considerations

- Stateless Lambda functions for horizontal scaling
- DynamoDB auto-scaling for traffic spikes
- CloudFront for global content delivery
- Consider SQS for async processing if needed
