import {
  DynamoDBClient,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import { Resource, NeedCategory, Coordinates } from '../types';
import { config } from '../config';

/**
 * Repository for managing Resource entities in DynamoDB
 * Implements CRUD operations with error handling
 */
export class ResourceRepository {
  private readonly docClient: DynamoDBDocumentClient;
  private readonly tableName: string;

  constructor(
    dynamoClient?: DynamoDBClient,
    tableName?: string
  ) {
    const client = dynamoClient || new DynamoDBClient({ region: config.aws.region });
    this.docClient = DynamoDBDocumentClient.from(client);
    this.tableName = tableName || config.dynamodb.resourcesTableName;
  }

  /**
   * Create a new resource in DynamoDB
   * @param resource - The resource to create
   * @returns The ID of the created resource
   * @throws Error if creation fails
   */
  async createResource(resource: Resource): Promise<string> {
    try {
      const item = {
        PK: `RESOURCE#${resource.id}`,
        SK: 'METADATA',
        GSI1PK: `CATEGORY#${resource.category}`,
        GSI1SK: `RESOURCE#${resource.id}`,
        ...resource,
      };

      await this.docClient.send(
        new PutCommand({
          TableName: this.tableName,
          Item: item,
          ConditionExpression: 'attribute_not_exists(PK)',
        })
      );

      return resource.id;
    } catch (error: any) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new Error(`Resource with ID ${resource.id} already exists`);
      }
      throw new Error(`Failed to create resource: ${error.message}`);
    }
  }

  /**
   * Update an existing resource
   * @param id - The resource ID
   * @param updates - Partial resource updates
   * @throws Error if update fails or resource not found
   */
  async updateResource(id: string, updates: Partial<Resource>): Promise<void> {
    // Check if there are any updates besides id
    const hasUpdates = Object.keys(updates).some(key => key !== 'id' && updates[key as keyof Resource] !== undefined);
    
    if (!hasUpdates) {
      throw new Error('No valid fields to update');
    }

    // Build update expression dynamically
    const updateExpressions: string[] = [];
    const expressionAttributeNames: Record<string, string> = {};
    const expressionAttributeValues: Record<string, any> = {};

    // Add updatedAt timestamp
    const updatedResource = {
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    let index = 0;
    for (const [key, value] of Object.entries(updatedResource)) {
      if (key !== 'id' && value !== undefined) {
        const attrName = `#attr${index}`;
        const attrValue = `:val${index}`;
        updateExpressions.push(`${attrName} = ${attrValue}`);
        expressionAttributeNames[attrName] = key;
        expressionAttributeValues[attrValue] = value;
        index++;
      }
    }

    // If category is updated, update GSI keys as well
    if (updates.category) {
      updateExpressions.push('#gsi1pk = :gsi1pk');
      expressionAttributeNames['#gsi1pk'] = 'GSI1PK';
      expressionAttributeValues[':gsi1pk'] = `CATEGORY#${updates.category}`;
    }

    try {
      await this.docClient.send(
        new UpdateCommand({
          TableName: this.tableName,
          Key: {
            PK: `RESOURCE#${id}`,
            SK: 'METADATA',
          },
          UpdateExpression: `SET ${updateExpressions.join(', ')}`,
          ExpressionAttributeNames: expressionAttributeNames,
          ExpressionAttributeValues: expressionAttributeValues,
          ConditionExpression: 'attribute_exists(PK)',
        })
      );
    } catch (error: any) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new Error(`Resource with ID ${id} not found`);
      }
      throw new Error(`Failed to update resource: ${error.message}`);
    }
  }

  /**
   * Delete a resource by ID
   * @param id - The resource ID
   * @throws Error if deletion fails
   */
  async deleteResource(id: string): Promise<void> {
    try {
      await this.docClient.send(
        new DeleteCommand({
          TableName: this.tableName,
          Key: {
            PK: `RESOURCE#${id}`,
            SK: 'METADATA',
          },
          ConditionExpression: 'attribute_exists(PK)',
        })
      );
    } catch (error: any) {
      if (error.name === 'ConditionalCheckFailedException') {
        throw new Error(`Resource with ID ${id} not found`);
      }
      throw new Error(`Failed to delete resource: ${error.message}`);
    }
  }

  /**
   * Get a resource by ID
   * @param id - The resource ID
   * @returns The resource or null if not found
   * @throws Error if retrieval fails
   */
  async getResource(id: string): Promise<Resource | null> {
    try {
      const result = await this.docClient.send(
        new GetCommand({
          TableName: this.tableName,
          Key: {
            PK: `RESOURCE#${id}`,
            SK: 'METADATA',
          },
        })
      );

      if (!result.Item) {
        return null;
      }

      // Remove DynamoDB-specific keys
      const { PK, SK, GSI1PK, GSI1SK, ...resource } = result.Item;
      return resource as Resource;
    } catch (error) {
      throw new Error(`Failed to get resource: ${(error as Error).message}`);
    }
  }

  /**
   * Query resources by category using GSI
   * @param category - The need category to filter by
   * @returns Array of resources in the category
   * @throws Error if query fails
   */
  async queryByCategory(category: NeedCategory): Promise<Resource[]> {
    try {
      const result = await this.docClient.send(
        new QueryCommand({
          TableName: this.tableName,
          IndexName: 'CategoryIndex',
          KeyConditionExpression: 'GSI1PK = :category',
          ExpressionAttributeValues: {
            ':category': `CATEGORY#${category}`,
          },
        })
      );

      if (!result.Items || result.Items.length === 0) {
        return [];
      }

      // Remove DynamoDB-specific keys from each item
      return result.Items.map((item) => {
        const { PK, SK, GSI1PK, GSI1SK, ...resource } = item;
        return resource as Resource;
      });
    } catch (error) {
      throw new Error(`Failed to query resources by category: ${(error as Error).message}`);
    }
  }

  /**
   * Query resources by location within a radius
   * Note: This is a basic implementation that fetches all resources and filters in-memory.
   * For production, consider using DynamoDB Geospatial indexing or a dedicated geospatial database.
   * 
   * @param coordinates - Center point coordinates
   * @param radiusMiles - Search radius in miles
   * @returns Array of resources within the radius
   */
  async queryByLocation(coordinates: Coordinates, radiusMiles: number): Promise<Resource[]> {
    try {
      // For now, we'll need to scan all resources and filter by distance
      // This is not optimal for large datasets but works for MVP
      // In production, consider using geohashing or a dedicated geospatial solution
      
      // This method would need to be implemented with a scan operation
      // and distance calculation, but that's beyond the scope of basic CRUD
      // We'll leave this as a placeholder for now
      throw new Error('queryByLocation not yet implemented - use queryByCategory and filter in ResourceMatcher');
    } catch (error) {
      throw new Error(`Failed to query resources by location: ${(error as Error).message}`);
    }
  }
}
