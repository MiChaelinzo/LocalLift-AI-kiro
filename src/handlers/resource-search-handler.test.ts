import { APIGatewayProxyEvent } from 'aws-lambda';
import { NeedCategory } from '../types';

// Create mock instances
const mockFindNearbyResources = jest.fn();
const mockExpandSearchRadius = jest.fn();
const mockCalculateDistance = jest.fn();

// Mock the dependencies before importing handler
jest.mock('../services/resource-matcher', () => {
  return {
    ResourceMatcher: jest.fn().mockImplementation(() => ({
      findNearbyResources: mockFindNearbyResources,
      expandSearchRadius: mockExpandSearchRadius,
      rankByDistance: jest.fn((resources) => resources),
      filterByEligibility: jest.fn((resources) => resources),
    })),
  };
});

jest.mock('../repositories/resource-repository', () => {
  return {
    ResourceRepository: jest.fn().mockImplementation(() => ({})),
  };
});

jest.mock('../services/location-service-adapter', () => {
  return {
    LocationServiceAdapter: jest.fn().mockImplementation(() => ({
      calculateDistance: mockCalculateDistance,
      geocodeAddress: jest.fn(),
      reverseGeocode: jest.fn(),
      findWithinRadius: jest.fn(),
    })),
  };
});

import { handler } from './resource-search-handler';

describe('Resource Search Handler', () => {
  const mockEvent = (queryParams: Record<string, string>): APIGatewayProxyEvent => ({
    queryStringParameters: queryParams,
    requestContext: {
      requestId: 'test-request-id',
    } as any,
  } as APIGatewayProxyEvent);

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Set up default mock implementations
    mockFindNearbyResources.mockResolvedValue([]);
    mockExpandSearchRadius.mockResolvedValue([]);
    mockCalculateDistance.mockReturnValue(0);
  });

  describe('Parameter Validation', () => {
    it('should return 400 when required parameters are missing', async () => {
      const event = mockEvent({});
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('MISSING_PARAMETERS');
    });

    it('should return 400 when latitude is missing', async () => {
      const event = mockEvent({
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
      });
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('MISSING_PARAMETERS');
    });

    it('should return 400 when coordinates are invalid', async () => {
      const event = mockEvent({
        latitude: 'invalid',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
      });
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_COORDINATES');
    });

    it('should return 400 when latitude is out of range', async () => {
      const event = mockEvent({
        latitude: '95',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
      });
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_COORDINATES');
    });

    it('should return 400 when category is invalid', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: 'INVALID_CATEGORY',
      });
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_CATEGORY');
    });

    it('should return 400 when radius is invalid', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
        radius: '150',
      });
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_RADIUS');
    });

    it('should return 400 when page is less than 1', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
        page: '0',
      });
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_PAGE');
    });

    it('should return 400 when pageSize is out of range', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
        pageSize: '150',
      });
      const result = await handler(event);

      expect(result.statusCode).toBe(400);
      const body = JSON.parse(result.body);
      expect(body.error.code).toBe('INVALID_PAGE_SIZE');
    });
  });

  describe('Pagination', () => {
    it('should use default pagination values when not provided', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
      });

      mockFindNearbyResources.mockResolvedValue([]);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.data.pagination.page).toBe(1);
      expect(body.data.pagination.pageSize).toBe(10);
    });

    it('should respect custom pagination parameters', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
        page: '2',
        pageSize: '5',
      });

      mockFindNearbyResources.mockResolvedValue([]);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.data.pagination.page).toBe(2);
      expect(body.data.pagination.pageSize).toBe(5);
    });

    it('should correctly paginate results', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
        page: '2',
        pageSize: '3',
      });

      // Create 10 mock resources
      const mockResources = Array.from({ length: 10 }, (_, i) => ({
        id: `resource-${i}`,
        name: `Resource ${i}`,
        category: NeedCategory.FOOD,
        address: {
          street: `${i} Main St`,
          city: 'San Francisco',
          state: 'CA',
          zipCode: '94102',
          country: 'USA',
        },
        coordinates: { latitude: 37.7749, longitude: -122.4194 },
        hours: {},
        contact: { phone: '555-0100' },
        eligibility: { requirements: [], restrictions: [] },
        services: [],
        languages: ['en'],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));

      mockFindNearbyResources.mockResolvedValue(mockResources);
      mockCalculateDistance.mockReturnValue(1.5);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      
      // Page 2 with pageSize 3 should return resources 3, 4, 5 (indices 3-5)
      expect(body.data.resources).toHaveLength(3);
      expect(body.data.resources[0].id).toBe('resource-3');
      expect(body.data.resources[1].id).toBe('resource-4');
      expect(body.data.resources[2].id).toBe('resource-5');
      
      expect(body.data.pagination.total).toBe(10);
      expect(body.data.pagination.totalPages).toBe(4);
    });
  });

  describe('Search Functionality', () => {
    it('should search for resources with valid parameters', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
        radius: '10',
      });

      const mockResource = {
        id: 'resource-1',
        name: 'Food Bank',
        category: NeedCategory.FOOD,
        address: {
          street: '123 Main St',
          city: 'San Francisco',
          state: 'CA',
          zipCode: '94102',
          country: 'USA',
        },
        coordinates: { latitude: 37.7749, longitude: -122.4194 },
        hours: { monday: { open: '09:00', close: '17:00' } },
        contact: { phone: '555-0100' },
        eligibility: { requirements: [], restrictions: [] },
        services: ['food distribution'],
        languages: ['en', 'es'],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      mockFindNearbyResources.mockResolvedValue([mockResource]);
      mockCalculateDistance.mockReturnValue(2.3);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(true);
      expect(body.data.resources).toHaveLength(1);
      expect(body.data.resources[0].name).toBe('Food Bank');
      expect(body.data.resources[0].distance).toBe(2.3);
    });

    it('should expand search radius when no results found', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
        radius: '5',
      });

      const mockResource = {
        id: 'resource-1',
        name: 'Distant Food Bank',
        category: NeedCategory.FOOD,
        address: {
          street: '456 Far St',
          city: 'Oakland',
          state: 'CA',
          zipCode: '94601',
          country: 'USA',
        },
        coordinates: { latitude: 37.8044, longitude: -122.2712 },
        hours: {},
        contact: { phone: '555-0200' },
        eligibility: { requirements: [], restrictions: [] },
        services: [],
        languages: ['en'],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // First call returns empty, second call (expanded) returns results
      mockFindNearbyResources.mockResolvedValue([]);
      mockExpandSearchRadius.mockResolvedValue([mockResource]);
      mockCalculateDistance.mockReturnValue(8.5);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      expect(body.data.resources).toHaveLength(1);
      expect(mockExpandSearchRadius).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle AWS service errors gracefully', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
      });

      mockFindNearbyResources.mockRejectedValue(
        new Error('DynamoDB connection failed')
      );

      const result = await handler(event);

      expect(result.statusCode).toBe(503);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('SERVICE_UNAVAILABLE');
    });

    it('should handle unexpected errors', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
      });

      mockFindNearbyResources.mockRejectedValue(
        new Error('Unexpected error')
      );

      const result = await handler(event);

      expect(result.statusCode).toBe(500);
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('INTERNAL_ERROR');
    });
  });

  describe('Response Format', () => {
    it('should include CORS headers', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
      });

      mockFindNearbyResources.mockResolvedValue([]);

      const result = await handler(event);

      expect(result.headers).toHaveProperty('Access-Control-Allow-Origin', '*');
      expect(result.headers).toHaveProperty('Access-Control-Allow-Credentials', true);
      expect(result.headers).toHaveProperty('Content-Type', 'application/json');
    });

    it('should include all required resource fields in response', async () => {
      const event = mockEvent({
        latitude: '37.7749',
        longitude: '-122.4194',
        category: NeedCategory.FOOD,
      });

      const mockResource = {
        id: 'resource-1',
        name: 'Food Bank',
        category: NeedCategory.FOOD,
        address: {
          street: '123 Main St',
          city: 'San Francisco',
          state: 'CA',
          zipCode: '94102',
          country: 'USA',
        },
        coordinates: { latitude: 37.7749, longitude: -122.4194 },
        hours: { monday: { open: '09:00', close: '17:00' } },
        contact: { phone: '555-0100', email: 'info@foodbank.org' },
        eligibility: { requirements: ['ID required'], restrictions: [] },
        services: ['food distribution'],
        languages: ['en', 'es'],
        requiresAppointment: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      mockFindNearbyResources.mockResolvedValue([mockResource]);
      mockCalculateDistance.mockReturnValue(1.2);

      const result = await handler(event);

      expect(result.statusCode).toBe(200);
      const body = JSON.parse(result.body);
      const resource = body.data.resources[0];
      
      // Validates Requirements 2.1, 2.2, 2.4
      expect(resource).toHaveProperty('id');
      expect(resource).toHaveProperty('name');
      expect(resource).toHaveProperty('category');
      expect(resource).toHaveProperty('address');
      expect(resource).toHaveProperty('coordinates');
      expect(resource).toHaveProperty('distance');
      expect(resource).toHaveProperty('hours');
      expect(resource).toHaveProperty('contact');
      expect(resource).toHaveProperty('eligibility');
      expect(resource).toHaveProperty('services');
      expect(resource).toHaveProperty('languages');
      expect(resource).toHaveProperty('requiresAppointment');
    });
  });
});
