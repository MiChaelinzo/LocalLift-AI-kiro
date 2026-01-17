import { ResourceMatcher } from './resource-matcher';
import { ResourceRepository } from '../repositories/resource-repository';
import { LocationServiceAdapter } from './location-service-adapter';
import { Resource, NeedCategory, Coordinates, UserProfile } from '../types';

describe('ResourceMatcher', () => {
  let resourceMatcher: ResourceMatcher;
  let mockResourceRepository: jest.Mocked<ResourceRepository>;
  let mockLocationService: jest.Mocked<LocationServiceAdapter>;

  // Sample test data
  const userLocation: Coordinates = { latitude: 40.7128, longitude: -74.0060 }; // New York City
  
  const sampleResources: Resource[] = [
    {
      id: 'resource-1',
      name: 'Food Bank A',
      category: NeedCategory.FOOD,
      address: {
        street: '123 Main St',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        country: 'US',
      },
      coordinates: { latitude: 40.7589, longitude: -73.9851 }, // ~3 miles away
      hours: {},
      contact: { phone: '555-0001' },
      eligibility: { requirements: [], restrictions: [] },
      services: ['Food Distribution'],
      languages: ['en'],
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    },
    {
      id: 'resource-2',
      name: 'Food Bank B',
      category: NeedCategory.FOOD,
      address: {
        street: '456 Oak Ave',
        city: 'New York',
        state: 'NY',
        zipCode: '10002',
        country: 'US',
      },
      coordinates: { latitude: 40.7489, longitude: -73.9680 }, // ~4 miles away
      hours: {},
      contact: { phone: '555-0002' },
      eligibility: { requirements: ['Income verification'], restrictions: [] },
      services: ['Food Distribution'],
      languages: ['en', 'es'],
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    },
    {
      id: 'resource-3',
      name: 'Food Bank C',
      category: NeedCategory.FOOD,
      address: {
        street: '789 Elm St',
        city: 'New York',
        state: 'NY',
        zipCode: '10003',
        country: 'US',
      },
      coordinates: { latitude: 40.7300, longitude: -74.0000 }, // ~1.5 miles away
      hours: {},
      contact: { phone: '555-0003' },
      eligibility: { requirements: [], restrictions: [] },
      services: ['Food Distribution'],
      languages: ['en'],
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
    },
  ];

  beforeEach(() => {
    // Create mock instances
    mockResourceRepository = {
      queryByCategory: jest.fn(),
    } as any;

    mockLocationService = {
      calculateDistance: jest.fn(),
    } as any;

    resourceMatcher = new ResourceMatcher(mockResourceRepository, mockLocationService);
  });

  describe('findNearbyResources', () => {
    it('should find resources within specified radius', async () => {
      mockResourceRepository.queryByCategory.mockResolvedValue(sampleResources);
      
      // Mock distance calculations
      mockLocationService.calculateDistance
        .mockReturnValueOnce(3.0)  // resource-1
        .mockReturnValueOnce(4.0)  // resource-2
        .mockReturnValueOnce(1.5)  // resource-3
        .mockReturnValueOnce(3.0)  // resource-1 (for sorting)
        .mockReturnValueOnce(4.0)  // resource-2 (for sorting)
        .mockReturnValueOnce(1.5); // resource-3 (for sorting)

      const results = await resourceMatcher.findNearbyResources(
        userLocation,
        NeedCategory.FOOD,
        5
      );

      expect(results).toHaveLength(3);
      expect(mockResourceRepository.queryByCategory).toHaveBeenCalledWith(NeedCategory.FOOD);
    });

    it('should filter out resources beyond radius', async () => {
      mockResourceRepository.queryByCategory.mockResolvedValue(sampleResources);
      
      // Mock distance calculations - only resource-3 is within 2 miles
      mockLocationService.calculateDistance
        .mockReturnValueOnce(3.0)  // resource-1 (filtered out)
        .mockReturnValueOnce(4.0)  // resource-2 (filtered out)
        .mockReturnValueOnce(1.5); // resource-3 (included)

      const results = await resourceMatcher.findNearbyResources(
        userLocation,
        NeedCategory.FOOD,
        2
      );

      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('resource-3');
    });

    it('should throw error for invalid location', async () => {
      await expect(
        resourceMatcher.findNearbyResources(
          {} as Coordinates,
          NeedCategory.FOOD,
          5
        )
      ).rejects.toThrow('Invalid location coordinates provided');
    });

    it('should throw error for invalid radius', async () => {
      await expect(
        resourceMatcher.findNearbyResources(
          userLocation,
          NeedCategory.FOOD,
          0
        )
      ).rejects.toThrow('Radius must be greater than 0');
    });
  });

  describe('rankByDistance', () => {
    it('should sort resources by distance in ascending order', () => {
      // Mock distance calculations - sort will call this multiple times
      mockLocationService.calculateDistance.mockImplementation((userLoc, resourceCoords) => {
        if (resourceCoords.latitude === 40.7589) return 3.0;  // resource-1
        if (resourceCoords.latitude === 40.7489) return 4.0;  // resource-2
        if (resourceCoords.latitude === 40.7300) return 1.5;  // resource-3
        return 0;
      });

      const ranked = resourceMatcher.rankByDistance(sampleResources, userLocation);

      expect(ranked).toHaveLength(3);
      expect(ranked[0].id).toBe('resource-3'); // Closest
      expect(ranked[1].id).toBe('resource-1');
      expect(ranked[2].id).toBe('resource-2'); // Farthest
    });

    it('should not mutate original array', () => {
      const originalOrder = [...sampleResources];
      
      mockLocationService.calculateDistance.mockImplementation((userLoc, resourceCoords) => {
        if (resourceCoords.latitude === 40.7589) return 3.0;  // resource-1
        if (resourceCoords.latitude === 40.7489) return 4.0;  // resource-2
        if (resourceCoords.latitude === 40.7300) return 1.5;  // resource-3
        return 0;
      });

      resourceMatcher.rankByDistance(sampleResources, userLocation);

      expect(sampleResources).toEqual(originalOrder);
    });

    it('should throw error for invalid user location', () => {
      expect(() => {
        resourceMatcher.rankByDistance(sampleResources, {} as Coordinates);
      }).toThrow('Invalid user location coordinates provided');
    });
  });

  describe('filterByEligibility', () => {
    it('should include resources with no eligibility requirements', () => {
      const userProfile: UserProfile = {};
      
      const filtered = resourceMatcher.filterByEligibility(sampleResources, userProfile);

      expect(filtered).toHaveLength(3);
    });

    it('should include resources with eligibility requirements (MVP behavior)', () => {
      const userProfile: UserProfile = { income: 'low' };
      
      const filtered = resourceMatcher.filterByEligibility(sampleResources, userProfile);

      // In MVP, we include all resources and let conversation engine handle eligibility
      expect(filtered).toHaveLength(3);
    });

    it('should handle empty resource array', () => {
      const userProfile: UserProfile = {};
      
      const filtered = resourceMatcher.filterByEligibility([], userProfile);

      expect(filtered).toHaveLength(0);
    });
  });

  describe('expandSearchRadius', () => {
    it('should expand from 5 miles to 10 miles', async () => {
      mockResourceRepository.queryByCategory.mockResolvedValue(sampleResources);
      
      // Mock distances for 10-mile search
      mockLocationService.calculateDistance
        .mockReturnValueOnce(8.0)  // resource-1
        .mockReturnValueOnce(9.0)  // resource-2
        .mockReturnValueOnce(7.0)  // resource-3
        .mockReturnValueOnce(8.0)  // sorting
        .mockReturnValueOnce(9.0)
        .mockReturnValueOnce(7.0);

      const results = await resourceMatcher.expandSearchRadius(
        userLocation,
        NeedCategory.FOOD,
        5
      );

      expect(results).toHaveLength(3);
      expect(mockResourceRepository.queryByCategory).toHaveBeenCalledWith(NeedCategory.FOOD);
    });

    it('should expand from 10 miles to 25 miles', async () => {
      mockResourceRepository.queryByCategory.mockResolvedValue(sampleResources);
      
      mockLocationService.calculateDistance
        .mockReturnValueOnce(20.0)
        .mockReturnValueOnce(22.0)
        .mockReturnValueOnce(18.0)
        .mockReturnValueOnce(20.0)
        .mockReturnValueOnce(22.0)
        .mockReturnValueOnce(18.0);

      const results = await resourceMatcher.expandSearchRadius(
        userLocation,
        NeedCategory.FOOD,
        10
      );

      expect(results).toHaveLength(3);
    });

    it('should return empty array when at maximum radius', async () => {
      const results = await resourceMatcher.expandSearchRadius(
        userLocation,
        NeedCategory.FOOD,
        25
      );

      expect(results).toHaveLength(0);
    });

    it('should return empty array for invalid current radius', async () => {
      const results = await resourceMatcher.expandSearchRadius(
        userLocation,
        NeedCategory.FOOD,
        15 // Not in SEARCH_RADII
      );

      expect(results).toHaveLength(0);
    });

    it('should recursively expand if no results at next tier', async () => {
      // First call (10 miles) returns empty, should try 25 miles
      mockResourceRepository.queryByCategory
        .mockResolvedValueOnce([]) // 10 miles - no results
        .mockResolvedValueOnce(sampleResources); // 25 miles - has results
      
      mockLocationService.calculateDistance
        .mockReturnValueOnce(20.0)
        .mockReturnValueOnce(22.0)
        .mockReturnValueOnce(18.0)
        .mockReturnValueOnce(20.0)
        .mockReturnValueOnce(22.0)
        .mockReturnValueOnce(18.0);

      const results = await resourceMatcher.expandSearchRadius(
        userLocation,
        NeedCategory.FOOD,
        5
      );

      expect(results).toHaveLength(3);
      expect(mockResourceRepository.queryByCategory).toHaveBeenCalledTimes(2);
    });

    it('should throw error for invalid location', async () => {
      await expect(
        resourceMatcher.expandSearchRadius(
          {} as Coordinates,
          NeedCategory.FOOD,
          5
        )
      ).rejects.toThrow('Invalid location coordinates provided');
    });
  });
});
