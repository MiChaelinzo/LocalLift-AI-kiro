import { APIGatewayProxyEvent, Context } from 'aws-lambda';
import { handler } from './partner-api-handler';
import { ResourceRepository } from '../repositories/resource-repository';
import { LocationServiceAdapter } from '../services/location-service-adapter';
import { NeedCategory, Resource, ResourceInput } from '../types';

// Mock dependencies
jest.mock('../repositories/resource-repository');
jest.mock('../services/location-service-adapter');

describe('Partner API Handler', () => {
  const mockPartnerContext = {
    partnerId: 'partner-123',
    organizationName: 'Test Partner Org',
  };

  const mockResource: Resource = {
    id: 'resource-123',
    name: 'Test Food Bank',
    category: NeedCategory.FOOD,
    address: {
      street: '123 Main St',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98101',
      country: 'USA',
    },
    coordinates: {
      latitude: 47.6062,
      longitude: -122.3321,
    },
    hours: {
      monday: { open: '09:00', close: '17:00' },
    },
    contact: {
      phone: '206-555-0100',
      email: 'info@foodbank.org',
    },
    eligibility: {
      requirements: [],
      restrictions: [],
    },
    services: ['Food distribution'],
    languages: ['en', 'es'],
    partnerId: 'partner-123',
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock the ResourceRepository constructor and methods
    (ResourceRepository as jest.MockedClass<typeof ResourceRepository>).mockImplementation(() => {
      return {
        createResource: jest.fn().mockResolvedValue(undefined),
        updateResource: jest.fn().mockResolvedValue(undefined),
        deleteResource: jest.fn().mockResolvedValue(undefined),
        getResource: jest.fn().mockResolvedValue(null),
        queryByCategory: jest.fn().mockResolvedValue([]),
        queryByLocation: jest.fn().mockResolvedValue([]),
      } as any;
    });
    
    // Mock the LocationServiceAdapter constructor and methods
    (LocationServiceAdapter as jest.MockedClass<typeof LocationServiceAdapter>).mockImplementation(() => {
      return {
        geocodeAddress: jest.fn().mockResolvedValue({
          latitude: 47.6062,
          longitude: -122.3321,
        }),
        reverseGeocode: jest.fn().mockResolvedValue({} as any),
        calculateDistance: jest.fn().mockReturnValue(5),
        findWithinRadius: jest.fn().mockReturnValue([]),
      } as any;
    });
  });

  const createMockEvent = (
    method: string,
    path: string,
    body?: any,
    headers?: Record<string, string>
  ): APIGatewayProxyEvent => {
    return {
      httpMethod: method,
      path,
      body: body ? JSON.stringify(body) : null,
      headers: headers || {
        'x-api-key': 'test-api-key',
        'x-partner-id': 'partner-123',
      },
      requestContext: {
        requestId: 'test-request-id',
      } as any,
      queryStringParameters: null,
      pathParameters: null,
      stageVariables: null,
      isBase64Encoded: false,
      multiValueHeaders: {},
      multiValueQueryStringParameters: null,
      resource: '',
    };
  };

  // Helper to get mock instances
  const getMockRepository = () => {
    const repo = new ResourceRepository();
    return repo as jest.Mocked<ResourceRepository>;
  };

  const getMockLocationService = () => {
    const service = new LocationServiceAdapter();
    return service as jest.Mocked<LocationServiceAdapter>;
  };

  describe('Authentication Middleware', () => {
    it('should reject requests without API key', async () => {
      const event = createMockEvent('GET', '/partner/resources', undefined, {
        'x-partner-id': 'partner-123',
      });

      const result = await handler(event);

      expect(result.statusCode).toBe(401);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject requests without partner ID', async () => {
      const event = createMockEvent('GET', '/partner/resources', undefined, {
        'x-api-key': 'test-api-key',
      });

      const result = await handler(event);

      expect(result.statusCode).toBe(401);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('UNAUTHORIZED');
    });

    it('should accept requests with valid API key and partner ID', async () => {
      const event = createMockEvent('GET', '/partner/resources');
      
      const mockRepo = getMockRepository();
      mockRepo.queryByCategory.mockResolvedValue([]);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(true);
    });

    it('should accept case-insensitive header names', async () => {
      const event = createMockEvent('GET', '/partner/resources', undefined, {
        'X-API-Key': 'test-api-key',
        'X-Partner-Id': 'partner-123',
      });
      
      const mockRepo = getMockRepository();
      mockRepo.queryByCategory.mockResolvedValue([]);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
    });
  });

  describe('Authorization Checks', () => {
    it('should allow partner to access their own resource', async () => {
      const event = createMockEvent('GET', '/api/partner/resources/resource-123');
      
      const mockRepo = getMockRepository();
      mockRepo.getResource.mockResolvedValue(mockResource);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(true);
      expect(body.data.resource.id).toBe('resource-123');
    });

    it('should deny partner access to another partner\'s resource', async () => {
      const event = createMockEvent('GET', '/api/partner/resources/resource-456');
      
      const otherPartnerResource = { ...mockResource, partnerId: 'partner-456' };
      const mockRepo = getMockRepository();
      mockRepo.getResource.mockResolvedValue(otherPartnerResource);

      const result = await handler(event);

      expect(result.statusCode).toBe(403);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN');
    });

    it('should deny update to resource owned by another partner', async () => {
      const event = createMockEvent('PUT', '/api/partner/resources/resource-456', {
        name: 'Updated Name',
      });
      
      const otherPartnerResource = { ...mockResource, partnerId: 'partner-456' };
      const mockRepo = getMockRepository();
      mockRepo.getResource.mockResolvedValue(otherPartnerResource);

      const result = await handler(event);

      expect(result.statusCode).toBe(403);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN');
    });

    it('should deny delete to resource owned by another partner', async () => {
      const event = createMockEvent('DELETE', '/api/partner/resources/resource-456');
      
      const otherPartnerResource = { ...mockResource, partnerId: 'partner-456' };
      const mockRepo = getMockRepository();
      mockRepo.getResource.mockResolvedValue(otherPartnerResource);

      const result = await handler(event);

      expect(result.statusCode).toBe(403);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('CRUD Endpoints', () => {
    describe('List Resources (GET /partner/resources)', () => {
      it('should list all resources for the authenticated partner', async () => {
        const event = createMockEvent('GET', '/api/partner/resources');
        
        const partnerResources = [mockResource, { ...mockResource, id: 'resource-456' }];
        const otherResources = [{ ...mockResource, id: 'resource-789', partnerId: 'partner-456' }];
        
        const mockRepo = getMockRepository();
        mockRepo.queryByCategory
          .mockResolvedValueOnce(partnerResources)
          .mockResolvedValue(otherResources);

        const result = await handler(event);

        expect(result.statusCode).toBe(200);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(true);
        expect(body.data.resources).toHaveLength(2);
        expect(body.data.total).toBe(2);
        expect(body.data.resources.every((r: Resource) => r.partnerId === 'partner-123')).toBe(true);
      });

      it('should return empty array when partner has no resources', async () => {
        const event = createMockEvent('GET', '/api/partner/resources');
        
        const mockRepo = getMockRepository();
        mockRepo.queryByCategory.mockResolvedValue([]);

        const result = await handler(event);

        expect(result.statusCode).toBe(200);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(true);
        expect(body.data.resources).toHaveLength(0);
        expect(body.data.total).toBe(0);
      });
    });

    describe('Get Resource (GET /partner/resources/:id)', () => {
      it('should return a specific resource owned by the partner', async () => {
        const event = createMockEvent('GET', '/api/partner/resources/resource-123');
        
        const mockRepo = getMockRepository();
        mockRepo.getResource.mockResolvedValue(mockResource);

        const result = await handler(event);

        expect(result.statusCode).toBe(200);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(true);
        expect(body.data.resource.id).toBe('resource-123');
        expect(mockRepo.getResource).toHaveBeenCalledWith('resource-123');
      });

      it('should return 404 when resource does not exist', async () => {
        const event = createMockEvent('GET', '/api/partner/resources/nonexistent');
        
        const mockRepo = getMockRepository();
        mockRepo.getResource.mockResolvedValue(null);

        const result = await handler(event);

        expect(result.statusCode).toBe(404);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(false);
        expect(body.error.code).toBe('NOT_FOUND');
      });
    });

    describe('Create Resource (POST /partner/resources)', () => {
      const validResourceInput: ResourceInput = {
        name: 'New Food Bank',
        category: NeedCategory.FOOD,
        address: {
          street: '456 Oak Ave',
          city: 'Seattle',
          state: 'WA',
          zipCode: '98102',
          country: 'USA',
        },
        hours: {
          monday: { open: '09:00', close: '17:00' },
        },
        contact: {
          phone: '206-555-0200',
        },
        services: ['Food distribution'],
        languages: ['en'],
      };

      it('should create a new resource with valid input', async () => {
        const event = createMockEvent('POST', '/api/partner/resources', validResourceInput);
        
        const mockRepo = getMockRepository();
        const mockLocation = getMockLocationService();
        
        mockRepo.createResource.mockResolvedValue('new-resource-id');
        mockRepo.getResource.mockResolvedValue({
          ...mockResource,
          ...validResourceInput,
          id: 'new-resource-id',
        });

        const result = await handler(event);

        expect(result.statusCode).toBe(201);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(true);
        expect(body.data.resourceId).toBeDefined();
        expect(body.data.resource).toBeDefined();
        expect(mockLocation.geocodeAddress).toHaveBeenCalled();
        expect(mockRepo.createResource).toHaveBeenCalled();
      });

      it('should reject creation with missing required fields', async () => {
        const invalidInput = {
          name: 'Incomplete Resource',
          // Missing category, address, etc.
        };
        
        const event = createMockEvent('POST', '/api/partner/resources', invalidInput);

        const result = await handler(event);

        expect(result.statusCode).toBe(400);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(false);
        expect(body.error.code).toBe('VALIDATION_ERROR');
      });

      it('should reject creation with missing request body', async () => {
        const event = createMockEvent('POST', '/api/partner/resources');
        event.body = null;

        const result = await handler(event);

        expect(result.statusCode).toBe(400);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(false);
        expect(body.error.code).toBe('MISSING_BODY');
      });

      it('should handle geocoding failures gracefully', async () => {
        const event = createMockEvent('POST', '/api/partner/resources', validResourceInput);
        
        const mockLocation = getMockLocationService();
        mockLocation.geocodeAddress.mockRejectedValue(
          new Error('Geocoding service unavailable')
        );

        const result = await handler(event);

        expect(result.statusCode).toBe(400);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(false);
        expect(body.error.code).toBe('GEOCODING_FAILED');
      });
    });

    describe('Update Resource (PUT /partner/resources/:id)', () => {
      it('should update a resource owned by the partner', async () => {
        const updates = {
          name: 'Updated Food Bank Name',
          contact: {
            phone: '206-555-9999',
          },
        };
        
        const event = createMockEvent('PUT', '/api/partner/resources/resource-123', updates);
        
        const mockRepo = getMockRepository();
        mockRepo.getResource
          .mockResolvedValueOnce(mockResource)
          .mockResolvedValueOnce({ ...mockResource, ...updates });
        mockRepo.updateResource.mockResolvedValue(undefined);

        const result = await handler(event);

        expect(result.statusCode).toBe(200);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(true);
        expect(body.data.resource).toBeDefined();
        expect(mockRepo.updateResource).toHaveBeenCalledWith(
          'resource-123',
          updates
        );
      });

      it('should re-geocode when address is updated', async () => {
        const updates = {
          address: {
            street: '789 New St',
            city: 'Tacoma',
            state: 'WA',
            zipCode: '98401',
            country: 'USA',
          },
        };
        
        const event = createMockEvent('PUT', '/api/partner/resources/resource-123', updates);
        
        const newCoordinates = { latitude: 47.2529, longitude: -122.4443 };
        const mockLocation = getMockLocationService();
        const mockRepo = getMockRepository();
        
        mockLocation.geocodeAddress.mockResolvedValue(newCoordinates);
        mockRepo.getResource
          .mockResolvedValueOnce(mockResource)
          .mockResolvedValueOnce({ ...mockResource, ...updates, coordinates: newCoordinates });
        mockRepo.updateResource.mockResolvedValue(undefined);

        const result = await handler(event);

        expect(result.statusCode).toBe(200);
        expect(mockLocation.geocodeAddress).toHaveBeenCalled();
        expect(mockRepo.updateResource).toHaveBeenCalledWith(
          'resource-123',
          expect.objectContaining({
            address: updates.address,
            coordinates: newCoordinates,
          })
        );
      });

      it('should reject update with missing request body', async () => {
        const event = createMockEvent('PUT', '/api/partner/resources/resource-123');
        event.body = null;
        
        const mockRepo = getMockRepository();
        mockRepo.getResource.mockResolvedValue(mockResource);

        const result = await handler(event);

        expect(result.statusCode).toBe(400);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(false);
        expect(body.error.code).toBe('MISSING_BODY');
      });
    });

    describe('Delete Resource (DELETE /partner/resources/:id)', () => {
      it('should delete a resource owned by the partner', async () => {
        const event = createMockEvent('DELETE', '/api/partner/resources/resource-123');
        
        const mockRepo = getMockRepository();
        mockRepo.getResource.mockResolvedValue(mockResource);
        mockRepo.deleteResource.mockResolvedValue(undefined);

        const result = await handler(event);

        expect(result.statusCode).toBe(200);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(true);
        expect(body.data.message).toContain('deleted successfully');
        expect(body.data.resourceId).toBe('resource-123');
        expect(mockRepo.deleteResource).toHaveBeenCalledWith('resource-123');
      });

      it('should return 403 when trying to delete non-owned resource', async () => {
        const event = createMockEvent('DELETE', '/api/partner/resources/resource-456');
        
        const otherPartnerResource = { ...mockResource, partnerId: 'partner-456' };
        const mockRepo = getMockRepository();
        mockRepo.getResource.mockResolvedValue(otherPartnerResource);

        const result = await handler(event);

        expect(result.statusCode).toBe(403);
        const body = JSON.parse(result.body);
        expect(body.success).toBe(false);
        expect(body.error.code).toBe('FORBIDDEN');
        expect(mockRepo.deleteResource).not.toHaveBeenCalled();
      });
    });
  });

  describe('Error Handling', () => {
    it('should return 404 for unknown endpoints', async () => {
      const event = createMockEvent('GET', '/api/partner/unknown');

      const result = await handler(event);

      expect(result.statusCode).toBe(404);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('NOT_FOUND');
    });

    it('should handle DynamoDB errors gracefully', async () => {
      const event = createMockEvent('GET', '/api/partner/resources');
      
      const mockRepo = getMockRepository();
      mockRepo.queryByCategory.mockRejectedValue(
        new Error('DynamoDB connection failed')
      );

      const result = await handler(event);

      expect(result.statusCode).toBe(503);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('SERVICE_UNAVAILABLE');
      expect(body.error.message).toContain('technical difficulties');
    });

    it('should handle unexpected errors gracefully', async () => {
      const event = createMockEvent('GET', '/api/partner/resources');
      
      const mockRepo = getMockRepository();
      mockRepo.queryByCategory.mockRejectedValue(
        new Error('Unexpected error')
      );

      const result = await handler(event);

      expect(result.statusCode).toBe(500);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INTERNAL_ERROR');
    });
  });

  describe('CORS Headers', () => {
    it('should include CORS headers in all responses', async () => {
      const event = createMockEvent('GET', '/api/partner/resources');
      
      const mockRepo = getMockRepository();
      mockRepo.queryByCategory.mockResolvedValue([]);

      const result = await handler(event);

      expect(result.headers).toMatchObject({
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Credentials': true,
      });
    });
  });
});
