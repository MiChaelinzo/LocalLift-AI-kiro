import {
  DynamoDBClient,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand,
} from '@aws-sdk/lib-dynamodb';
import { SessionContext, DEFAULT_LANGUAGE } from '../types';
import { config } from '../config';
import { randomUUID } from 'crypto';

/**
 * SessionManager handles conversation state and user context across interactions
 * Implements automatic session expiration using DynamoDB TTL
 */
export class SessionManager {
  private readonly docClient: DynamoDBDocumentClient;
  private readonly tableName: string;
  private readonly ttlHours: number;

  constructor(
    dynamoClient?: DynamoDBClient,
    tableName?: string,
    ttlHours?: number
  ) {
    const client = dynamoClient || new DynamoDBClient({ region: config.aws.region });
    this.docClient = DynamoDBDocumentClient.from(client);
    this.tableName = tableName || config.dynamodb.sessionsTableName;
    this.ttlHours = ttlHours || config.app.sessionTtlHours;
  }

  /**
   * Create a new session with default context
   * @returns The session ID
   * @throws Error if creation fails
   */
  async createSession(): Promise<string> {
    const sessionId = randomUUID();
    const now = new Date();
    const ttlTimestamp = Math.floor(now.getTime() / 1000) + (this.ttlHours * 3600);

    try {
      const item = {
        PK: `SESSION#${sessionId}`,
        SK: 'CONTEXT',
        sessionId,
        conversationHistory: [],
        lastActivity: now.toISOString(),
        language: DEFAULT_LANGUAGE,
        ttl: ttlTimestamp,
      };

      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: item,
        })
      );

      return sessionId;
    } catch (error) {
      throw new Error(`Failed to create session: ${(error as Error).message}`);
    }
  }

  /**
   * Get session context by session ID
   * @param sessionId - The session ID
   * @returns The session context or null if not found/expired
   * @throws Error if retrieval fails
   */
  async getSession(sessionId: string): Promise<SessionContext | null> {
    try {
      const result = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: {
            PK: `SESSION#${sessionId}`,
            SK: 'CONTEXT',
          },
        })
      );

      if (!result.Item) {
        return null;
      }

      // Remove DynamoDB-specific keys
      const { PK, SK, ttl, ...sessionData } = result.Item;

      // Convert date strings back to Date objects
      const sessionContext: SessionContext = {
        ...sessionData,
        lastActivity: new Date(sessionData.lastActivity),
        conversationHistory: sessionData.conversationHistory.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp),
        })),
      } as SessionContext;

      return sessionContext;
    } catch (error) {
      throw new Error(`Failed to get session: ${(error as Error).message}`);
    }
  }

  /**
   * Update session context with new information
   * @param sessionId - The session ID
   * @param updates - Partial session context updates
   * @throws Error if update fails or session not found
   */
  async updateSession(
    sessionId: string,
    updates: Partial<SessionContext>
  ): Promise<void> {
    // Check if there are any updates besides sessionId
    const hasUpdates = Object.keys(updates).some(
      key => key !== 'sessionId' && updates[key as keyof SessionContext] !== undefined
    );

    if (!hasUpdates) {
      throw new Error('No valid fields to update');
    }

    // Build update expression dynamically
    const updateExpressions: string[] = [];
    const expressionAttributeNames: Record<string, string> = {};
    const expressionAttributeValues: Record<string, any> = {};

    // Always update lastActivity and TTL
    const now = new Date();
    const ttlTimestamp = Math.floor(now.getTime() / 1000) + (this.ttlHours * 3600);

    const updatedSession = {
      ...updates,
      lastActivity: now.toISOString(),
    };

    let index = 0;
    for (const [key, value] of Object.entries(updatedSession)) {
      if (key !== 'sessionId' && value !== undefined) {
        const attrName = `#attr${index}`;
        const attrValue = `:val${index}`;
        updateExpressions.push(`${attrName} = ${attrValue}`);
        expressionAttributeNames[attrName] = key;
        expressionAttributeValues[attrValue] = value;
        index++;
      }
    }

    // Update TTL to extend session lifetime
    updateExpressions.push('#ttl = :ttl');
    expressionAttributeNames['#ttl'] = 'ttl';
    expressionAttributeValues[':ttl'] = ttlTimestamp;

    try {
      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: {
            PK: `SESSION#${sessionId}`,
            SK: 'CONTEXT',
          },
          UpdateExpression: `SET ${updateExpressions.join(', ')}`,
          ExpressionAttributeNames: expressionAttributeNames,
          ExpressionAttributeValues: expressionAttributeValues,
          ConditionExpression: 'attribute_exists(PK)',
        })
      );
    } catch (error: any) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new Error(`Session with ID ${sessionId} not found`);
      }
      throw new Error(`Failed to update session: ${error.message}`);
    }
  }

  /**
   * End a session and clean up all data including PII
   * @param sessionId - The session ID
   * @throws Error if deletion fails
   */
  async endSession(sessionId: string): Promise<void> {
    try {
      await this.docClient.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: {
            PK: `SESSION#${sessionId}`,
            SK: 'CONTEXT',
          },
        })
      );
    } catch (error) {
      throw new Error(`Failed to end session: ${(error as Error).message}`);
    }
  }
}
