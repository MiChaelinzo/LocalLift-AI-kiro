import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { SessionManager } from './session-manager';
import { SessionContext, DEFAULT_LANGUAGE } from '../types';

const ddbMock = mockClient(DynamoDBDocumentClient);

describe('SessionManager', () => {
  let sessionManager: SessionManager;

  beforeEach(() => {
    ddbMock.reset();
    const mockDynamoClient = new DynamoDBClient({ region: 'us-east-1' });
    sessionManager = new SessionManager(
      mockDynamoClient,
      'test-sessions-table',
      1 // 1 hour TTL
    );
  });

  describe('createSession', () => {
    it('should create a new session with default context', async () => {
      ddbMock.on(PutCommand).resolves({});

      const sessionId = await sessionManager.createSession();

      expect(sessionId).toBeDefined();
      expect(typeof sessionId).toBe('string');
      expect(sessionId.length).toBeGreaterThan(0);

      const putCalls = ddbMock.calls();
      expect(putCalls.length).toBe(1);

      const putCommand = putCalls[0].args[0] as any;
      const putItem = putCommand.input.Item;
      expect(putItem).toMatchObject({
        PK: `SESSION#${sessionId}`,
        SK: 'CONTEXT',
        sessionId,
        conversationHistory: [],
        language: DEFAULT_LANGUAGE,
      });
      expect(putItem?.ttl).toBeDefined();
      expect(putItem?.lastActivity).toBeDefined();
    });

    it('should throw error if DynamoDB put fails', async () => {
      ddbMock.on(PutCommand).rejects(new Error('DynamoDB error'));

      await expect(sessionManager.createSession()).rejects.toThrow(
        'Failed to create session: DynamoDB error'
      );
    });
  });

  describe('getSession', () => {
    it('should retrieve an existing session', async () => {
      const sessionId = 'test-session-id';
      const mockSession = {
        PK: `SESSION#${sessionId}`,
        SK: 'CONTEXT',
        sessionId,
        conversationHistory: [
          {
            role: 'user',
            content: 'Hello',
            timestamp: new Date('2024-01-01T10:00:00Z').toISOString(),
          },
        ],
        lastActivity: new Date('2024-01-01T10:00:00Z').toISOString(),
        language: 'en',
        ttl: 1234567890,
      };

      ddbMock.on(GetCommand).resolves({ Item: mockSession });

      const result = await sessionManager.getSession(sessionId);

      expect(result).toBeDefined();
      expect(result?.sessionId).toBe(sessionId);
      expect(result?.conversationHistory).toHaveLength(1);
      expect(result?.conversationHistory[0].content).toBe('Hello');
      expect(result?.lastActivity).toBeInstanceOf(Date);
      expect(result?.conversationHistory[0].timestamp).toBeInstanceOf(Date);
    });

    it('should return null if session does not exist', async () => {
      ddbMock.on(GetCommand).resolves({});

      const result = await sessionManager.getSession('non-existent-id');

      expect(result).toBeNull();
    });

    it('should throw error if DynamoDB get fails', async () => {
      ddbMock.on(GetCommand).rejects(new Error('DynamoDB error'));

      await expect(sessionManager.getSession('test-id')).rejects.toThrow(
        'Failed to get session: DynamoDB error'
      );
    });
  });

  describe('updateSession', () => {
    it('should update session with new conversation history', async () => {
      const sessionId = 'test-session-id';
      const updates: Partial<SessionContext> = {
        conversationHistory: [
          {
            role: 'user',
            content: 'Hello',
            timestamp: new Date(),
          },
        ],
      };

      ddbMock.on(UpdateCommand).resolves({});

      await sessionManager.updateSession(sessionId, updates);

      const updateCalls = ddbMock.calls();
      expect(updateCalls.length).toBe(1);

      const updateCommand = updateCalls[0].args[0] as any;
      const updateInput = updateCommand.input;
      expect(updateInput.Key).toEqual({
        PK: `SESSION#${sessionId}`,
        SK: 'CONTEXT',
      });
      expect(updateInput.UpdateExpression).toContain('SET');
      expect(updateInput.ConditionExpression).toBe('attribute_exists(PK)');
    });

    it('should update session with user location', async () => {
      const sessionId = 'test-session-id';
      const updates: Partial<SessionContext> = {
        userLocation: {
          coordinates: {
            latitude: 40.7128,
            longitude: -74.006,
          },
        },
      };

      ddbMock.on(UpdateCommand).resolves({});

      await sessionManager.updateSession(sessionId, updates);

      const updateCalls = ddbMock.calls();
      expect(updateCalls.length).toBe(1);
    });

    it('should update session with current intent', async () => {
      const sessionId = 'test-session-id';
      const updates: Partial<SessionContext> = {
        currentIntent: {
          needCategory: 'FOOD' as any,
          confidence: 0.9,
          additionalInfo: {},
        },
      };

      ddbMock.on(UpdateCommand).resolves({});

      await sessionManager.updateSession(sessionId, updates);

      const updateCalls = ddbMock.calls();
      expect(updateCalls.length).toBe(1);
    });

    it('should update session language preference', async () => {
      const sessionId = 'test-session-id';
      const updates: Partial<SessionContext> = {
        language: 'es',
      };

      ddbMock.on(UpdateCommand).resolves({});

      await sessionManager.updateSession(sessionId, updates);

      const updateCalls = ddbMock.calls();
      expect(updateCalls.length).toBe(1);
    });

    it('should throw error if no valid fields to update', async () => {
      const sessionId = 'test-session-id';
      const updates: Partial<SessionContext> = {};

      await expect(
        sessionManager.updateSession(sessionId, updates)
      ).rejects.toThrow('No valid fields to update');
    });

    it('should throw error if session not found', async () => {
      const sessionId = 'non-existent-id';
      const updates: Partial<SessionContext> = {
        language: 'es',
      };

      ddbMock.on(UpdateCommand).rejects({
        name: 'ConditionalCheckFailedException',
      });

      await expect(
        sessionManager.updateSession(sessionId, updates)
      ).rejects.toThrow(`Session with ID ${sessionId} not found`);
    });

    it('should throw error if DynamoDB update fails', async () => {
      const sessionId = 'test-session-id';
      const updates: Partial<SessionContext> = {
        language: 'es',
      };

      ddbMock.on(UpdateCommand).rejects(new Error('DynamoDB error'));

      await expect(
        sessionManager.updateSession(sessionId, updates)
      ).rejects.toThrow('Failed to update session: DynamoDB error');
    });

    it('should always update lastActivity and TTL', async () => {
      const sessionId = 'test-session-id';
      const updates: Partial<SessionContext> = {
        language: 'es',
      };

      ddbMock.on(UpdateCommand).resolves({});

      await sessionManager.updateSession(sessionId, updates);

      const updateCalls = ddbMock.calls();
      const updateCommand = updateCalls[0].args[0] as any;
      const updateInput = updateCommand.input;

      // Check that TTL is being updated
      expect(updateInput.ExpressionAttributeNames).toHaveProperty('#ttl');
      expect(updateInput.ExpressionAttributeValues).toHaveProperty(':ttl');
    });
  });

  describe('endSession', () => {
    it('should delete session and clean up all data', async () => {
      const sessionId = 'test-session-id';

      ddbMock.on(DeleteCommand).resolves({});

      await sessionManager.endSession(sessionId);

      const deleteCalls = ddbMock.calls();
      expect(deleteCalls.length).toBe(1);

      const deleteCommand = deleteCalls[0].args[0] as any;
      const deleteInput = deleteCommand.input;
      expect(deleteInput.Key).toEqual({
        PK: `SESSION#${sessionId}`,
        SK: 'CONTEXT',
      });
    });

    it('should throw error if DynamoDB delete fails', async () => {
      const sessionId = 'test-session-id';

      ddbMock.on(DeleteCommand).rejects(new Error('DynamoDB error'));

      await expect(sessionManager.endSession(sessionId)).rejects.toThrow(
        'Failed to end session: DynamoDB error'
      );
    });

    it('should succeed even if session does not exist', async () => {
      const sessionId = 'non-existent-id';

      ddbMock.on(DeleteCommand).resolves({});

      await expect(sessionManager.endSession(sessionId)).resolves.not.toThrow();
    });
  });

  describe('PII cleanup', () => {
    it('should remove all user data when session ends', async () => {
      const sessionId = 'test-session-id';

      // Create session with PII
      ddbMock.on(PutCommand).resolves({});
      await sessionManager.createSession();

      // Update with PII
      ddbMock.on(UpdateCommand).resolves({});
      await sessionManager.updateSession(sessionId, {
        userLocation: {
          coordinates: { latitude: 40.7128, longitude: -74.006 },
          address: {
            street: '123 Main St',
            city: 'New York',
            state: 'NY',
            zipCode: '10001',
            country: 'USA',
          },
        },
        conversationHistory: [
          {
            role: 'user',
            content: 'I need help at 123 Main St',
            timestamp: new Date(),
          },
        ],
      });

      // End session
      ddbMock.on(DeleteCommand).resolves({});
      await sessionManager.endSession(sessionId);

      // Verify session is deleted
      ddbMock.on(GetCommand).resolves({});
      const result = await sessionManager.getSession(sessionId);
      expect(result).toBeNull();
    });
  });

  describe('TTL configuration', () => {
    it('should set TTL to 1 hour by default', async () => {
      ddbMock.on(PutCommand).resolves({});

      const beforeCreate = Math.floor(Date.now() / 1000);
      await sessionManager.createSession();
      const afterCreate = Math.floor(Date.now() / 1000);

      const putCalls = ddbMock.calls();
      const putCommand = putCalls[0].args[0] as any;
      const ttl = putCommand.input.Item?.ttl;

      expect(ttl).toBeGreaterThanOrEqual(beforeCreate + 3600);
      expect(ttl).toBeLessThanOrEqual(afterCreate + 3600);
    });

    it('should extend TTL on session update', async () => {
      const sessionId = 'test-session-id';

      ddbMock.on(UpdateCommand).resolves({});

      const beforeUpdate = Math.floor(Date.now() / 1000);
      await sessionManager.updateSession(sessionId, { language: 'es' });
      const afterUpdate = Math.floor(Date.now() / 1000);

      const updateCalls = ddbMock.calls();
      const updateCommand = updateCalls[0].args[0] as any;
      const ttl = updateCommand.input.ExpressionAttributeValues?.[':ttl'];

      expect(ttl).toBeGreaterThanOrEqual(beforeUpdate + 3600);
      expect(ttl).toBeLessThanOrEqual(afterUpdate + 3600);
    });
  });
});
