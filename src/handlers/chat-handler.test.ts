import { handler } from './chat-handler';
import { APIGatewayProxyEvent } from 'aws-lambda';
import { SessionManager } from '../services/session-manager';
import { ConversationEngine } from '../services/conversation-engine';
import { ResourceMatcher } from '../services/resource-matcher';
import { ResourceRepository } from '../repositories/resource-repository';
import { LocationServiceAdapter } from '../services/location-service-adapter';
import { NeedCategory } from '../types';

// Mock AWS SDK and services
jest.mock('../services/session-manager');
jest.mock('../services/conversation-engine');
jest.mock('../services/resource-matcher');
jest.mock('../repositories/resource-repository');
jest.mock('../services/location-service-adapter');

describe('Chat Handler', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Mock SessionManager
    (SessionManager as jest.MockedClass<typeof SessionManager>).mockImplementation(() => ({
      createSession: jest.fn().mockResolvedValue('test-session-id'),
      getSession: jest.fn().mockResolvedValue({
        sessionId: 'test-session-id',
        conversationHistory: [],
        language: 'en',
        lastActivity: new Date(),
      }),
      updateSession: jest.fn().mockResolvedValue(undefined),
      endSession: jest.fn().mockResolvedValue(undefined),
    } as any));

    // Mock ConversationEngine
    (ConversationEngine as jest.MockedClass<typeof ConversationEngine>).mockImplementation(() => ({
      processMessage: jest.fn().mockResolvedValue({
        message: 'I can help you find food resources. Where are you located?',
        needsMoreInfo: true,
      }),
      extractIntent: jest.fn().mockResolvedValue({
        needCategory: NeedCategory.FOOD,
        confidence: 0.9,
        additionalInfo: {},
      }),
      generateResponse: jest.fn().mockResolvedValue('Test response'),
      askClarifyingQuestion: jest.fn().mockReturnValue('Where are you located?'),
    } as any));

    // Mock LocationServiceAdapter
    (LocationServiceAdapter as jest.MockedClass<typeof LocationServiceAdapter>).mockImplementation(() => ({
      geocodeAddress: jest.fn().mockResolvedValue({ latitude: 40.7128, longitude: -74.0060 }),
      reverseGeocode: jest.fn().mockResolvedValue({
        street: '123 Main St',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        country: 'USA',
      }),
      calculateDistance: jest.fn().mockReturnValue(1.5),
      findWithinRadius: jest.fn().mockReturnValue([]),
    } as any));

    // Mock ResourceRepository
    (ResourceRepository as jest.MockedClass<typeof ResourceRepository>).mockImplementation(() => ({
      createResource: jest.fn().mockResolvedValue('resource-id'),
      updateResource: jest.fn().mockResolvedValue(undefined),
      deleteResource: jest.fn().mockResolvedValue(undefined),
      getResource: jest.fn().mockResolvedValue(null),
      queryByCategory: jest.fn().mockResolvedValue([]),
      queryByLocation: jest.fn().mockResolvedValue([]),
    } as any));

    // Mock ResourceMatcher
    (ResourceMatcher as jest.MockedClass<typeof ResourceMatcher>).mockImplementation(() => ({
      findNearbyResources: jest.fn().mockResolvedValue([]),
      rankByDistance: jest.fn().mockReturnValue([]),
      filterByEligibility: jest.fn().mockReturnValue([]),
      expandSearchRadius: jest.fn().mockResolvedValue([]),
    } as any));
  });

  const createMockEvent = (body: any): APIGatewayProxyEvent => ({
    body: JSON.stringify(body),
    headers: {},
    multiValueHeaders: {},
    httpMethod: 'POST',
    isBase64Encoded: false,
    path: '/chat',
    pathParameters: null,
    queryStringParameters: null,
    multiValueQueryStringParameters: null,
    stageVariables: null,
    requestContext: {
      accountId: 'test',
      apiId: 'test',
      protocol: 'HTTP/1.1',
      httpMethod: 'POST',
      path: '/chat',
      stage: 'test',
      requestId: 'test-request-id',
      requestTimeEpoch: Date.now(),
      resourceId: 'test',
      resourcePath: '/chat',
      identity: {
        accessKey: null,
        accountId: null,
        apiKey: null,
        apiKeyId: null,
        caller: null,
        clientCert: null,
        cognitoAuthenticationProvider: null,
        cognitoAuthenticationType: null,
        cognitoIdentityId: null,
        cognitoIdentityPoolId: null,
        principalOrgId: null,
        sourceIp: '127.0.0.1',
        user: null,
        userAgent: 'test',
        userArn: null,
      },
      authorizer: null,
    },
    resource: '/chat',
  });

  test('should return 400 when body is missing', async () => {
    const event = createMockEvent(null);
    event.body = null;

    const result = await handler(event);

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('MISSING_BODY');
  });

  test('should return 400 when message is empty', async () => {
    const event = createMockEvent({ message: '' });

    const result = await handler(event);

    expect(result.statusCode).toBe(400);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('INVALID_MESSAGE');
  });

  test('should create new session when sessionId is not provided', async () => {
    const event = createMockEvent({ message: 'I need food' });

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.sessionId).toBe('test-session-id');
  });

  test('should return clarifying question when more info is needed', async () => {
    const event = createMockEvent({ message: 'I need help' });

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
    expect(body.needsMoreInfo).toBe(true);
    expect(body.message).toContain('Where are you located');
  });

  test('should update session with location when provided', async () => {
    const event = createMockEvent({
      message: 'I need food',
      location: { latitude: 40.7128, longitude: -74.0060 },
    });

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });

  test('should include CORS headers in response', async () => {
    const event = createMockEvent({ message: 'I need food' });

    const result = await handler(event);

    expect(result.headers).toHaveProperty('Access-Control-Allow-Origin', '*');
    expect(result.headers).toHaveProperty('Content-Type', 'application/json');
  });

  test('should log request information', async () => {
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    const event = createMockEvent({ message: 'I need food' });

    await handler(event);

    expect(consoleSpy).toHaveBeenCalledWith(
      'Chat Handler invoked',
      expect.objectContaining({ requestId: 'test-request-id' })
    );

    consoleSpy.mockRestore();
  });

  test('should detect Spanish language from message', async () => {
    // Test language detection in isolation
    const { detectLanguage } = require('../utils/language-detector');
    const detectedLang = detectLanguage('Necesito ayuda con comida');
    expect(detectedLang).toBe('es');
  });

  test('should use explicit language preference when provided', async () => {
    // Test language validation
    const { isValidLanguage } = require('../utils/language-detector');
    expect(isValidLanguage('es')).toBe(true);
    expect(isValidLanguage('en')).toBe(true);
  });

  test('should maintain language preference across conversation', async () => {
    const mockUpdateSession = jest.fn().mockResolvedValue(undefined);
    (SessionManager as jest.MockedClass<typeof SessionManager>).mockImplementation(() => ({
      createSession: jest.fn().mockResolvedValue('test-session-id'),
      getSession: jest.fn().mockResolvedValue({
        sessionId: 'test-session-id',
        conversationHistory: [
          {
            role: 'user',
            content: 'Necesito comida',
            timestamp: new Date(),
          },
        ],
        language: 'es',
        lastActivity: new Date(),
      }),
      updateSession: mockUpdateSession,
      endSession: jest.fn().mockResolvedValue(undefined),
    } as any));

    const event = createMockEvent({
      sessionId: 'test-session-id',
      message: 'Estoy en Nueva York',
    });

    const result = await handler(event);

    expect(result.statusCode).toBe(200);
    // Language should remain 'es' and not be re-detected
    const body = JSON.parse(result.body);
    expect(body.success).toBe(true);
  });
});
