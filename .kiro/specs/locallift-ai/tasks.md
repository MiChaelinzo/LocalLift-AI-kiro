# Implementation Plan: LocalLift AI

## Overview

This implementation plan breaks down the LocalLift AI system into incremental, testable steps. We'll build the core backend services first (Lambda functions, DynamoDB integration, AWS service adapters), then add the conversational AI layer, and finally create the web frontend. Each major component includes property-based tests to validate correctness properties from the design.

## Tasks

- [x] 1. Set up project structure and AWS infrastructure
  - Initialize TypeScript project with necessary dependencies (AWS SDK, fast-check, Jest)
  - Configure AWS CDK or SAM for infrastructure as code
  - Set up DynamoDB table schemas (Resources, Sessions, Partners)
  - Configure environment variables and AWS credentials
  - _Requirements: 8.1, 8.2_

- [x] 2. Implement core data models and validation
  - [x] 2.1 Create TypeScript interfaces and types for all data models
    - Define Resource, Session, UserIntent, Location, Address types
    - Create enums for NeedCategory and other constants
    - _Requirements: 5.4_

  - [ ]* 2.2 Write property test for required field validation
    - **Property 16: Required Field Validation**
    - **Validates: Requirements 5.4**

  - [x] 2.3 Implement input validation functions
    - Validate resource creation/update inputs
    - Validate location formats (coordinates, addresses)
    - _Requirements: 5.4_

- [x] 3. Implement Resource Repository (DynamoDB integration)
  - [x] 3.1 Create ResourceRepository class with CRUD operations
    - Implement createResource, updateResource, deleteResource, getResource
    - Implement queryByCategory using GSI
    - Add error handling for DynamoDB operations
    - _Requirements: 5.1, 5.3_

  - [ ]* 3.2 Write property test for resource persistence round-trip
    - **Property 13: Resource Persistence Round-Trip**
    - **Validates: Requirements 5.1**

  - [ ]* 3.3 Write property test for update visibility consistency
    - **Property 15: Update Visibility Consistency**
    - **Validates: Requirements 5.3**

  - [ ]* 3.4 Write unit tests for error handling
    - Test DynamoDB connection failures
    - Test invalid resource IDs
    - _Requirements: 8.6_

- [x] 4. Implement Location Service Adapter
  - [x] 4.1 Create LocationServiceAdapter class
    - Implement geocodeAddress using Amazon Location Service
    - Implement calculateDistance using Haversine formula
    - Implement findWithinRadius for proximity search
    - Add caching layer for geocoding results
    - _Requirements: 2.1, 2.2_

  - [ ]* 4.2 Write property test for search radius constraint
    - **Property 5: Search Radius Constraint**
    - **Validates: Requirements 2.1**

  - [ ]* 4.3 Write unit tests for distance calculations
    - Test known coordinate pairs with expected distances
    - Test edge cases (same location, antipodal points)
    - _Requirements: 2.2_

- [x] 5. Implement Resource Matcher
  - [x] 5.1 Create ResourceMatcher class
    - Implement findNearbyResources with radius search
    - Implement rankByDistance for sorting results
    - Implement filterByEligibility
    - Implement expandSearchRadius with tiered approach (5mi → 10mi → 25mi)
    - _Requirements: 2.1, 2.2, 2.4, 2.5_

  - [ ]* 5.2 Write property test for distance-based ordering
    - **Property 6: Distance-Based Ordering**
    - **Validates: Requirements 2.2**

  - [ ]* 5.3 Write property test for category filtering correctness
    - **Property 8: Category Filtering Correctness**
    - **Validates: Requirements 2.4**

  - [ ]* 5.4 Write property test for search radius expansion
    - **Property 9: Search Radius Expansion**
    - **Validates: Requirements 2.5**

- [x] 6. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement Session Manager
  - [x] 7.1 Create SessionManager class
    - Implement createSession, getSession, updateSession, endSession
    - Configure DynamoDB TTL for automatic session expiration
    - Implement PII cleanup on session end
    - _Requirements: 7.1, 7.3, 7.4, 10.1, 10.4_

  - [ ]* 7.2 Write property test for session state persistence
    - **Property 18: Session State Persistence**
    - **Validates: Requirements 7.1, 7.3**

  - [ ]* 7.3 Write property test for session cleanup on end
    - **Property 20: Session Cleanup on End**
    - **Validates: Requirements 7.4, 10.1, 10.4**

  - [ ]* 7.4 Write property test for location storage round-trip
    - **Property 3: Location Storage Round-Trip**
    - **Validates: Requirements 1.3**

- [x] 8. Implement Conversation Engine with Bedrock integration
  - [x] 8.1 Create ConversationEngine class
    - Implement processMessage to handle user input
    - Implement extractIntent using Amazon Bedrock
    - Implement generateResponse with prompt engineering
    - Implement askClarifyingQuestion for missing information
    - Add conversation history management
    - _Requirements: 1.1, 1.2, 1.4, 1.5, 7.2_

  - [ ]* 8.2 Write property test for intent extraction completeness
    - **Property 1: Intent Extraction Completeness**
    - **Validates: Requirements 1.1**

  - [ ]* 8.3 Write property test for clarification on ambiguity
    - **Property 2: Clarification on Ambiguity**
    - **Validates: Requirements 1.2, 1.4**

  - [ ]* 8.4 Write property test for category recognition coverage
    - **Property 4: Category Recognition Coverage**
    - **Validates: Requirements 1.5**

  - [ ]* 8.5 Write property test for context-aware responses
    - **Property 19: Context-Aware Responses**
    - **Validates: Requirements 7.2**

  - [ ]* 8.6 Write unit tests for Bedrock integration
    - Test with mock Bedrock responses
    - Test error handling for API failures
    - _Requirements: 8.3, 8.6_

- [x] 9. Implement response formatting and display logic
  - [x] 9.1 Create response formatter functions
    - Implement formatResourceDisplay with all required fields
    - Implement formatEligibilityInfo with no-restriction indication
    - Implement formatNextSteps for actionable guidance
    - Implement formatAppointmentInfo for conditional display
    - _Requirements: 2.3, 3.1, 3.4, 4.1, 4.2, 4.3_

  - [ ]* 9.2 Write property test for resource display completeness
    - **Property 7: Resource Display Completeness**
    - **Validates: Requirements 2.3, 3.1, 4.2**

  - [ ]* 9.3 Write property test for no-restriction indication
    - **Property 10: No-Restriction Indication**
    - **Validates: Requirements 3.4**

  - [ ]* 9.4 Write property test for guidance presence
    - **Property 11: Guidance Presence**
    - **Validates: Requirements 4.1**

  - [ ]* 9.5 Write property test for appointment information conditional display
    - **Property 12: Appointment Information Conditional Display**
    - **Validates: Requirements 4.3**

- [x] 10. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Implement Lambda function handlers
  - [x] 11.1 Create Chat Handler Lambda function
    - Wire together SessionManager, ConversationEngine, ResourceMatcher
    - Implement request/response handling
    - Add error handling and logging
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 2.5_

  - [x] 11.2 Create Resource Search Lambda function
    - Implement standalone resource search endpoint
    - Add pagination support
    - _Requirements: 2.1, 2.2, 2.4_

  - [ ] 11.3 Create Partner API Lambda functions
    - Implement authentication middleware
    - Implement CRUD endpoints for partner resource management
    - Add authorization checks
    - _Requirements: 5.2_

  - [ ]* 11.4 Write property test for partner authorization enforcement
    - **Property 14: Partner Authorization Enforcement**
    - **Validates: Requirements 5.2**

  - [ ]* 11.5 Write property test for AWS service error handling
    - **Property 21: AWS Service Error Handling**
    - **Validates: Requirements 8.6**

  - [ ]* 11.6 Write integration tests for Lambda handlers
    - Test end-to-end chat flow
    - Test resource search with various filters
    - Test partner CRUD operations
    - _Requirements: 1.1, 2.1, 5.2_

- [x] 12. Implement multi-language support
  - [x] 12.1 Add language detection and selection
    - Implement language preference storage in session
    - Add language parameter to Bedrock prompts
    - Create translation layer for system messages
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

  - [ ]* 12.2 Write property test for language response consistency
    - **Property 17: Language Response Consistency**
    - **Validates: Requirements 6.2**

  - [ ]* 12.3 Write unit tests for English and Spanish support
    - Test basic conversations in both languages
    - Verify resource information translation
    - _Requirements: 6.4_

- [x] 13. Create web frontend
  - [x] 13.1 Build chat interface UI
    - Create React/Vue components for chat interface
    - Implement message display with user/assistant distinction
    - Add input field with send button
    - Implement loading indicators
    - _Requirements: 9.2_

  - [x] 13.2 Implement resource display components
    - Create resource card components
    - Add map integration for location display
    - Implement "Get Directions" functionality
    - _Requirements: 2.3, 4.4_

  - [x] 13.3 Add location input handling
    - Implement browser geolocation API
    - Add manual address entry option
    - Display current location to user
    - _Requirements: 1.3_

  - [x] 13.4 Connect frontend to API Gateway
    - Implement API client for Lambda functions
    - Add error handling and retry logic
    - Implement session management
    - _Requirements: 7.1_

  - [ ]* 13.5 Write unit tests for frontend components
    - Test chat message rendering
    - Test resource card display
    - Test location input handling
    - _Requirements: 2.3, 4.4_

- [x] 14. Deploy infrastructure and application
  - [x] 14.1 Deploy AWS infrastructure
    - Deploy DynamoDB tables
    - Deploy Lambda functions
    - Configure API Gateway
    - Set up CloudFront distribution
    - _Requirements: 8.1, 8.2, 8.5_

  - [x] 14.2 Deploy frontend to S3
    - Build production frontend bundle
    - Upload to S3 bucket
    - Configure CloudFront caching
    - _Requirements: 8.5_

  - [x] 14.3 Seed initial resource data
    - Create sample resources for testing
    - Import real community resource data if available
    - _Requirements: 5.1_

- [ ] 15. Final checkpoint - End-to-end testing
  - Test complete user flows from frontend to backend
  - Verify all AWS services are properly integrated
  - Test error handling and edge cases
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each property test references a specific correctness property from the design document
- Checkpoints ensure incremental validation and provide opportunities for user feedback
- All Lambda functions should be kept under 10MB for AWS Free Tier optimization
- Use environment variables for AWS service configuration to support local development
- Property tests use fast-check with minimum 100 iterations per test
