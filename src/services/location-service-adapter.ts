import {
  LocationClient,
  SearchPlaceIndexForTextCommand,
  SearchPlaceIndexForPositionCommand,
} from '@aws-sdk/client-location';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { Coordinates, Address } from '../types';
import config from '../config';

/**
 * LocationServiceAdapter provides geocoding and distance calculation capabilities
 * using Amazon Location Service with caching for geocoding results.
 */
export class LocationServiceAdapter {
  private locationClient: LocationClient;
  private dynamoClient: DynamoDBDocumentClient;
  private cacheTableName: string;
  private cacheTtlHours: number;

  constructor(
    locationClient?: LocationClient,
    dynamoClient?: DynamoDBDocumentClient,
    cacheTableName: string = 'LocalLift-GeocodingCache',
    cacheTtlHours: number = 24
  ) {
    this.locationClient = locationClient || new LocationClient({ region: config.aws.region });
    
    const baseClient = dynamoClient || new DynamoDBClient({ region: config.aws.region });
    this.dynamoClient = dynamoClient || DynamoDBDocumentClient.from(baseClient);
    
    this.cacheTableName = cacheTableName;
    this.cacheTtlHours = cacheTtlHours;
  }

  /**
   * Geocodes an address string to coordinates using Amazon Location Service.
   * Results are cached in DynamoDB to reduce API calls.
   * 
   * @param address - Address string to geocode
   * @returns Promise resolving to coordinates
   * @throws Error if geocoding fails or no results found
   */
  async geocodeAddress(address: string): Promise<Coordinates> {
    if (!address || address.trim().length === 0) {
      throw new Error('Address cannot be empty');
    }

    const normalizedAddress = address.trim().toLowerCase();
    
    // Check cache first
    const cached = await this.getCachedGeocode(normalizedAddress);
    if (cached) {
      return cached;
    }

    try {
      const command = new SearchPlaceIndexForTextCommand({
        IndexName: config.location.placeIndex,
        Text: address,
        MaxResults: 1,
      });

      const response = await this.locationClient.send(command);

      if (!response.Results || response.Results.length === 0) {
        throw new Error(`No geocoding results found for address: ${address}`);
      }

      const result = response.Results[0];
      const point = result.Place?.Geometry?.Point;

      if (!point || point.length < 2) {
        throw new Error(`Invalid geocoding response for address: ${address}`);
      }

      const coordinates: Coordinates = {
        longitude: point[0],
        latitude: point[1],
      };

      // Cache the result
      await this.cacheGeocode(normalizedAddress, coordinates);

      return coordinates;
    } catch (error) {
      if (error instanceof Error && error.message.includes('No geocoding results')) {
        throw error;
      }
      throw new Error(`Geocoding failed for address "${address}": ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Reverse geocodes coordinates to an address using Amazon Location Service.
   * 
   * @param coordinates - Coordinates to reverse geocode
   * @returns Promise resolving to address
   * @throws Error if reverse geocoding fails
   */
  async reverseGeocode(coordinates: Coordinates): Promise<Address> {
    if (!this.isValidCoordinates(coordinates)) {
      throw new Error('Invalid coordinates provided');
    }

    try {
      const command = new SearchPlaceIndexForPositionCommand({
        IndexName: config.location.placeIndex,
        Position: [coordinates.longitude, coordinates.latitude],
        MaxResults: 1,
      });

      const response = await this.locationClient.send(command);

      if (!response.Results || response.Results.length === 0) {
        throw new Error('No reverse geocoding results found');
      }

      const place = response.Results[0].Place;
      
      if (!place) {
        throw new Error('Invalid reverse geocoding response');
      }

      const address: Address = {
        street: place.Street || '',
        city: place.Municipality || '',
        state: place.Region || '',
        zipCode: place.PostalCode || '',
        country: place.Country || 'US',
      };

      return address;
    } catch (error) {
      throw new Error(`Reverse geocoding failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Calculates the distance between two coordinates using the Haversine formula.
   * Returns distance in miles.
   * 
   * @param point1 - First coordinate point
   * @param point2 - Second coordinate point
   * @returns Distance in miles
   */
  calculateDistance(point1: Coordinates, point2: Coordinates): number {
    if (!this.isValidCoordinates(point1) || !this.isValidCoordinates(point2)) {
      throw new Error('Invalid coordinates provided');
    }

    const R = 3959; // Earth's radius in miles
    
    const lat1Rad = this.toRadians(point1.latitude);
    const lat2Rad = this.toRadians(point2.latitude);
    const deltaLat = this.toRadians(point2.latitude - point1.latitude);
    const deltaLon = this.toRadians(point2.longitude - point1.longitude);

    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(lat1Rad) * Math.cos(lat2Rad) *
      Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    const distance = R * c;

    return distance;
  }

  /**
   * Finds all points within a specified radius from a center point.
   * 
   * @param center - Center coordinate point
   * @param radiusMiles - Search radius in miles
   * @param points - Array of coordinate points to filter
   * @returns Array of coordinates within the radius
   */
  findWithinRadius(center: Coordinates, radiusMiles: number, points: Coordinates[]): Coordinates[] {
    if (!this.isValidCoordinates(center)) {
      throw new Error('Invalid center coordinates provided');
    }

    if (radiusMiles <= 0) {
      throw new Error('Radius must be greater than 0');
    }

    return points.filter(point => {
      if (!this.isValidCoordinates(point)) {
        return false;
      }
      
      const distance = this.calculateDistance(center, point);
      return distance <= radiusMiles;
    });
  }

  /**
   * Retrieves cached geocoding result from DynamoDB.
   * 
   * @param address - Normalized address string
   * @returns Cached coordinates or null if not found or expired
   */
  private async getCachedGeocode(address: string): Promise<Coordinates | null> {
    try {
      const command = new GetCommand({
        TableName: this.cacheTableName,
        Key: {
          address,
        },
      });

      const response = await this.dynamoClient.send(command);

      if (!response.Item) {
        return null;
      }

      // Check if cache entry has expired
      const now = Math.floor(Date.now() / 1000);
      if (response.Item.ttl && response.Item.ttl < now) {
        return null;
      }

      return {
        latitude: response.Item.latitude,
        longitude: response.Item.longitude,
      };
    } catch (error) {
      // If cache lookup fails, continue without cache
      console.warn('Cache lookup failed:', error);
      return null;
    }
  }

  /**
   * Caches geocoding result in DynamoDB with TTL.
   * 
   * @param address - Normalized address string
   * @param coordinates - Coordinates to cache
   */
  private async cacheGeocode(address: string, coordinates: Coordinates): Promise<void> {
    try {
      const ttl = Math.floor(Date.now() / 1000) + (this.cacheTtlHours * 3600);

      const command = new PutCommand({
        TableName: this.cacheTableName,
        Item: {
          address,
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
          ttl,
          cachedAt: new Date().toISOString(),
        },
      });

      await this.dynamoClient.send(command);
    } catch (error) {
      // If caching fails, log but don't throw - geocoding still succeeded
      console.warn('Failed to cache geocoding result:', error);
    }
  }

  /**
   * Validates that coordinates are within valid ranges.
   * 
   * @param coordinates - Coordinates to validate
   * @returns True if valid, false otherwise
   */
  private isValidCoordinates(coordinates: Coordinates): boolean {
    return (
      coordinates &&
      typeof coordinates.latitude === 'number' &&
      typeof coordinates.longitude === 'number' &&
      coordinates.latitude >= -90 &&
      coordinates.latitude <= 90 &&
      coordinates.longitude >= -180 &&
      coordinates.longitude <= 180 &&
      !isNaN(coordinates.latitude) &&
      !isNaN(coordinates.longitude)
    );
  }

  /**
   * Converts degrees to radians.
   * 
   * @param degrees - Angle in degrees
   * @returns Angle in radians
   */
  private toRadians(degrees: number): number {
    return degrees * (Math.PI / 180);
  }
}

export default LocationServiceAdapter;
