import { ResourceRepository } from './resource-repository';
import { Resource, NeedCategory } from '../types';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBDocumentClient, PutCommand, GetCommand, UpdateCommand, DeleteCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';

// Create mock for DynamoDB Document Client
const ddbMock = mockClient(DynamoDBDocumentClient);

describe('ResourceRepository', () => {
  let repository: ResourceRepository;
  
  const mockResource: Resource = {
    id: 'test-resource-1',
    name: 'Test Food Bank',
    category: NeedCategory.FOOD,
    address: {
      street: '123 Main St',
      city: 'Springfield',
      state: 'IL',
      zipCode: '62701',
      country: 'USA',
    },
    coordinates: {
      latitude: 39.7817,
      longitude: -89.6501,
    },
    hours: {
      monday: { open: '09:00', close: '17:00' },
      tuesday: { open: '09:00', close: '17:00' },
    },
    contact: {
      phone: '555-0100',
      email: 'info@testfoodbank.org',
      website: 'https://testfoodbank.org',
    },
    eligibility: {
      requirements: ['Proof of residence'],
      restrictions: [],
    },
    services: ['Food distribution', 'Meal programs'],
    languages: ['en', 'es'],
    partnerId: 'partner-1',
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  };

  beforeEach(() => {
    ddbMock.reset();
    const mockDynamoClient = new DynamoDBClient({ region: 'us-east-1' });
    repository = new ResourceRepository(mockDynamoClient, 'TestTable');
  });

  describe('createResource', () => {
    it('should create a resource successfully', async () => {
      ddbMock.on(PutCommand).resolves({});

      const result = await repository.createResource(mockResource);

      expect(result).toBe(mockResource.id);
      expect(ddbMock.calls()).toHaveLength(1);
    });

    it('should throw error if resource already exists', async () => {
      ddbMock.on(PutCommand).rejects({
        name: 'ConditionalCheckFailedException',
        message: 'Item already exists',
      });

      await expect(repository.createResource(mockResource)).rejects.toThrow(
        `Resource with ID ${mockResource.id} already exists`
      );
    });

    it('should throw error on DynamoDB failure', async () => {
      ddbMock.on(PutCommand).rejects(new Error('DynamoDB error'));

      await expect(repository.createResource(mockResource)).rejects.toThrow(
        'Failed to create resource'
      );
    });
  });

  describe('getResource', () => {
    it('should retrieve a resource by ID', async () => {
      ddbMock.on(GetCommand).resolves({
        Item: {
          PK: `RESOURCE#${mockResource.id}`,
          SK: 'METADATA',
          GSI1PK: `CATEGORY#${mockResource.category}`,
          GSI1SK: `RESOURCE#${mockResource.id}`,
          ...mockResource,
        },
      });

      const result = await repository.getResource(mockResource.id);

      expect(result).toEqual(mockResource);
      expect(ddbMock.calls()).toHaveLength(1);
    });

    it('should return null if resource not found', async () => {
      ddbMock.on(GetCommand).resolves({});

      const result = await repository.getResource('non-existent-id');

      expect(result).toBeNull();
    });

    it('should throw error on DynamoDB failure', async () => {
      ddbMock.on(GetCommand).rejects(new Error('DynamoDB error'));

      await expect(repository.getResource(mockResource.id)).rejects.toThrow(
        'Failed to get resource'
      );
    });
  });

  describe('updateResource', () => {
    it('should update a resource successfully', async () => {
      ddbMock.on(UpdateCommand).resolves({});

      const updates = { name: 'Updated Food Bank' };
      await repository.updateResource(mockResource.id, updates);

      expect(ddbMock.calls()).toHaveLength(1);
    });

    it('should throw error if resource not found', async () => {
      ddbMock.on(UpdateCommand).rejects({
        name: 'ConditionalCheckFailedException',
        message: 'Item does not exist',
      });

      await expect(
        repository.updateResource('non-existent-id', { name: 'Updated' })
      ).rejects.toThrow('Resource with ID non-existent-id not found');
    });

    it('should update GSI keys when category is updated', async () => {
      ddbMock.on(UpdateCommand).resolves({});

      const updates = { category: NeedCategory.HOUSING };
      await repository.updateResource(mockResource.id, updates);

      expect(ddbMock.calls()).toHaveLength(1);
    });

    it('should throw error if no valid fields to update', async () => {
      await expect(repository.updateResource(mockResource.id, {})).rejects.toThrow(
        'No valid fields to update'
      );
    });

    it('should throw error on DynamoDB failure', async () => {
      ddbMock.on(UpdateCommand).rejects(new Error('DynamoDB error'));

      await expect(
        repository.updateResource(mockResource.id, { name: 'Updated' })
      ).rejects.toThrow('Failed to update resource');
    });
  });

  describe('deleteResource', () => {
    it('should delete a resource successfully', async () => {
      ddbMock.on(DeleteCommand).resolves({});

      await repository.deleteResource(mockResource.id);

      expect(ddbMock.calls()).toHaveLength(1);
    });

    it('should throw error if resource not found', async () => {
      ddbMock.on(DeleteCommand).rejects({
        name: 'ConditionalCheckFailedException',
        message: 'Item does not exist',
      });

      await expect(repository.deleteResource('non-existent-id')).rejects.toThrow(
        'Resource with ID non-existent-id not found'
      );
    });

    it('should throw error on DynamoDB failure', async () => {
      ddbMock.on(DeleteCommand).rejects(new Error('DynamoDB error'));

      await expect(repository.deleteResource(mockResource.id)).rejects.toThrow(
        'Failed to delete resource'
      );
    });
  });

  describe('queryByCategory', () => {
    it('should query resources by category', async () => {
      const mockResources = [
        {
          PK: 'RESOURCE#test-1',
          SK: 'METADATA',
          GSI1PK: 'CATEGORY#FOOD',
          GSI1SK: 'RESOURCE#test-1',
          ...mockResource,
          id: 'test-1',
        },
        {
          PK: 'RESOURCE#test-2',
          SK: 'METADATA',
          GSI1PK: 'CATEGORY#FOOD',
          GSI1SK: 'RESOURCE#test-2',
          ...mockResource,
          id: 'test-2',
          name: 'Another Food Bank',
        },
      ];

      ddbMock.on(QueryCommand).resolves({
        Items: mockResources,
      });

      const result = await repository.queryByCategory(NeedCategory.FOOD);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('test-1');
      expect(result[1].id).toBe('test-2');
      expect(ddbMock.calls()).toHaveLength(1);
    });

    it('should return empty array if no resources found', async () => {
      ddbMock.on(QueryCommand).resolves({ Items: [] });

      const result = await repository.queryByCategory(NeedCategory.HOUSING);

      expect(result).toEqual([]);
    });

    it('should throw error on DynamoDB failure', async () => {
      ddbMock.on(QueryCommand).rejects(new Error('DynamoDB error'));

      await expect(repository.queryByCategory(NeedCategory.FOOD)).rejects.toThrow(
        'Failed to query resources by category'
      );
    });
  });

  describe('queryByLocation', () => {
    it('should throw not implemented error', async () => {
      const coordinates = { latitude: 39.7817, longitude: -89.6501 };
      
      await expect(repository.queryByLocation(coordinates, 10)).rejects.toThrow(
        'queryByLocation not yet implemented'
      );
    });
  });
});
