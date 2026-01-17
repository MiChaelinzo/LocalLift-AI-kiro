import { LocationServiceAdapter } from './location-service-adapter';
import { LocationClient } from '@aws-sdk/client-location';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { Coordinates } from '../types';

const locationClientMock = mockClient(LocationClient);
const dynamoClientMock = mockClient(DynamoDBDocumentClient);

describe('LocationServiceAdapter', () => {
  let adapter: LocationServiceAdapter;
  let mockLocationClient: LocationClient;
  let mockDynamoClient: DynamoDBDocumentClient;

  beforeEach(() => {
    locationClientMock.reset();
    dynamoClientMock.reset();
    
    mockLocationClient = locationClientMock as unknown as LocationClient;
    mockDynamoClient = dynamoClientMock as unknown as DynamoDBDocumentClient;
    
    adapter = new LocationServiceAdapter(
      mockLocationClient,
      mockDynamoClient,
      'TestGeocodingCache',
      24
    );
  });

  describe('geocodeAddress', () => {
    it('should geocode a valid address', async () => {
      const address = '123 Main St, Seattle, WA 98101';
      
      dynamoClientMock.resolves({ Item: undefined });
      
      locationClientMock.resolves({
        Results: [
          {
            Place: {
              Geometry: {
                Point: [-122.3321, 47.6062],
              },
            },
          },
        ],
      });

      const result = await adapter.geocodeAddress(address);

      expect(result).toEqual({
        longitude: -122.3321,
        latitude: 47.6062,
      });
    });

    it('should throw error for empty address', async () => {
      await expect(adapter.geocodeAddress('')).rejects.toThrow('Address cannot be empty');
      await expect(adapter.geocodeAddress('   ')).rejects.toThrow('Address cannot be empty');
    });

    it('should throw error when no results found', async () => {
      dynamoClientMock.resolves({ Item: undefined });
      locationClientMock.resolves({ Results: [] });

      await expect(adapter.geocodeAddress('Invalid Address XYZ123')).rejects.toThrow(
        'No geocoding results found'
      );
    });

    it('should return cached result when available', async () => {
      const address = '123 Main St, Seattle, WA';
      const cachedCoords = { latitude: 47.6062, longitude: -122.3321 };
      const futureTimestamp = Math.floor(Date.now() / 1000) + 3600;

      dynamoClientMock.resolves({
        Item: {
          address: address.toLowerCase(),
          latitude: cachedCoords.latitude,
          longitude: cachedCoords.longitude,
          ttl: futureTimestamp,
        },
      });

      const result = await adapter.geocodeAddress(address);

      expect(result).toEqual(cachedCoords);
      expect(locationClientMock.calls()).toHaveLength(0);
    });
  });

  describe('reverseGeocode', () => {
    it('should reverse geocode valid coordinates', async () => {
      const coords: Coordinates = { latitude: 47.6062, longitude: -122.3321 };

      locationClientMock.resolves({
        Results: [
          {
            Place: {
              Geometry: {
                Point: [-122.3321, 47.6062],
              },
              Street: '123 Main St',
              Municipality: 'Seattle',
              Region: 'WA',
              PostalCode: '98101',
              Country: 'US',
            },
          },
        ],
      });

      const result = await adapter.reverseGeocode(coords);

      expect(result).toEqual({
        street: '123 Main St',
        city: 'Seattle',
        state: 'WA',
        zipCode: '98101',
        country: 'US',
      });
    });

    it('should throw error for invalid coordinates', async () => {
      const invalidCoords = { latitude: 91, longitude: -122 };

      await expect(adapter.reverseGeocode(invalidCoords)).rejects.toThrow(
        'Invalid coordinates provided'
      );
    });

    it('should throw error when no results found', async () => {
      const coords: Coordinates = { latitude: 0, longitude: 0 };
      locationClientMock.resolves({ Results: [] });

      await expect(adapter.reverseGeocode(coords)).rejects.toThrow(
        'No reverse geocoding results found'
      );
    });
  });

  describe('calculateDistance', () => {
    it('should calculate distance between two points correctly', () => {
      const seattle: Coordinates = { latitude: 47.6062, longitude: -122.3321 };
      const portland: Coordinates = { latitude: 45.5152, longitude: -122.6784 };

      const distance = adapter.calculateDistance(seattle, portland);

      // Distance between Seattle and Portland is approximately 145 miles
      expect(distance).toBeGreaterThan(140);
      expect(distance).toBeLessThan(150);
    });

    it('should return 0 for same location', () => {
      const location: Coordinates = { latitude: 47.6062, longitude: -122.3321 };

      const distance = adapter.calculateDistance(location, location);

      expect(distance).toBe(0);
    });

    it('should calculate distance for nearby points', () => {
      const point1: Coordinates = { latitude: 47.6062, longitude: -122.3321 };
      const point2: Coordinates = { latitude: 47.6100, longitude: -122.3350 };

      const distance = adapter.calculateDistance(point1, point2);

      // These points are very close, should be less than 1 mile
      expect(distance).toBeLessThan(1);
      expect(distance).toBeGreaterThan(0);
    });

    it('should throw error for invalid coordinates', () => {
      const valid: Coordinates = { latitude: 47.6062, longitude: -122.3321 };
      const invalid: Coordinates = { latitude: 91, longitude: -122.3321 };

      expect(() => adapter.calculateDistance(valid, invalid)).toThrow(
        'Invalid coordinates provided'
      );
    });

    it('should handle antipodal points', () => {
      const point1: Coordinates = { latitude: 0, longitude: 0 };
      const point2: Coordinates = { latitude: 0, longitude: 180 };

      const distance = adapter.calculateDistance(point1, point2);

      // Half the Earth's circumference in miles (approximately 12,450 miles)
      expect(distance).toBeGreaterThan(12000);
      expect(distance).toBeLessThan(13000);
    });
  });

  describe('findWithinRadius', () => {
    it('should find points within radius', () => {
      const center: Coordinates = { latitude: 47.6062, longitude: -122.3321 };
      const points: Coordinates[] = [
        { latitude: 47.6100, longitude: -122.3350 }, // Very close
        { latitude: 47.6500, longitude: -122.3500 }, // ~3 miles
        { latitude: 48.0000, longitude: -122.5000 }, // ~30 miles
        { latitude: 45.5152, longitude: -122.6784 }, // Portland, ~145 miles
      ];

      const result = adapter.findWithinRadius(center, 5, points);

      expect(result).toHaveLength(2);
      expect(result).toContainEqual(points[0]);
      expect(result).toContainEqual(points[1]);
    });

    it('should return empty array when no points within radius', () => {
      const center: Coordinates = { latitude: 47.6062, longitude: -122.3321 };
      const points: Coordinates[] = [
        { latitude: 45.5152, longitude: -122.6784 }, // Portland, ~145 miles
        { latitude: 40.7128, longitude: -74.0060 },  // New York, ~2400 miles
      ];

      const result = adapter.findWithinRadius(center, 10, points);

      expect(result).toHaveLength(0);
    });

    it('should return all points when radius is large', () => {
      const center: Coordinates = { latitude: 47.6062, longitude: -122.3321 };
      const points: Coordinates[] = [
        { latitude: 47.6100, longitude: -122.3350 },
        { latitude: 47.6500, longitude: -122.3500 },
        { latitude: 48.0000, longitude: -122.5000 },
      ];

      const result = adapter.findWithinRadius(center, 100, points);

      expect(result).toHaveLength(3);
    });

    it('should filter out invalid coordinates', () => {
      const center: Coordinates = { latitude: 47.6062, longitude: -122.3321 };
      const points: Coordinates[] = [
        { latitude: 47.6100, longitude: -122.3350 },
        { latitude: 91, longitude: -122.3321 }, // Invalid
        { latitude: 47.6500, longitude: -122.3500 },
        { latitude: NaN, longitude: -122.3321 }, // Invalid
      ];

      const result = adapter.findWithinRadius(center, 10, points);

      expect(result).toHaveLength(2);
      expect(result).toContainEqual(points[0]);
      expect(result).toContainEqual(points[2]);
    });

    it('should throw error for invalid center coordinates', () => {
      const invalidCenter: Coordinates = { latitude: 91, longitude: -122.3321 };
      const points: Coordinates[] = [{ latitude: 47.6100, longitude: -122.3350 }];

      expect(() => adapter.findWithinRadius(invalidCenter, 10, points)).toThrow(
        'Invalid center coordinates provided'
      );
    });

    it('should throw error for negative radius', () => {
      const center: Coordinates = { latitude: 47.6062, longitude: -122.3321 };
      const points: Coordinates[] = [{ latitude: 47.6100, longitude: -122.3350 }];

      expect(() => adapter.findWithinRadius(center, -5, points)).toThrow(
        'Radius must be greater than 0'
      );
    });

    it('should throw error for zero radius', () => {
      const center: Coordinates = { latitude: 47.6062, longitude: -122.3321 };
      const points: Coordinates[] = [{ latitude: 47.6100, longitude: -122.3350 }];

      expect(() => adapter.findWithinRadius(center, 0, points)).toThrow(
        'Radius must be greater than 0'
      );
    });
  });
});
