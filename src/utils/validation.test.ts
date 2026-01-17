import {
  validateResource,
  validateResourceUpdate,
  validateAddress,
  validateCoordinates,
  validateLocation,
  validateContactInfo,
  validateOperatingHours,
} from './validation';
import { NeedCategory, Address, Coordinates, ContactInfo, OperatingHours } from '../types';

describe('Validation Functions', () => {
  describe('validateAddress', () => {
    it('should validate a complete address', () => {
      const address: Address = {
        street: '123 Main St',
        city: 'Springfield',
        state: 'IL',
        zipCode: '62701',
        country: 'USA',
      };
      const result = validateAddress(address);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject address with missing required fields', () => {
      const address = {
        street: '123 Main St',
        city: '',
        state: 'IL',
        zipCode: '62701',
        country: 'USA',
      };
      const result = validateAddress(address);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('City is required');
    });

    it('should reject invalid ZIP code format', () => {
      const address: Address = {
        street: '123 Main St',
        city: 'Springfield',
        state: 'IL',
        zipCode: 'ABCDE',
        country: 'USA',
      };
      const result = validateAddress(address);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('ZIP code must be in format 12345 or 12345-6789');
    });
  });

  describe('validateCoordinates', () => {
    it('should validate valid coordinates', () => {
      const coords: Coordinates = {
        latitude: 39.7817,
        longitude: -89.6501,
      };
      const result = validateCoordinates(coords);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject latitude out of range', () => {
      const coords = {
        latitude: 95,
        longitude: -89.6501,
      };
      const result = validateCoordinates(coords);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Latitude must be between -90 and 90');
    });

    it('should reject longitude out of range', () => {
      const coords = {
        latitude: 39.7817,
        longitude: -200,
      };
      const result = validateCoordinates(coords);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Longitude must be between -180 and 180');
    });
  });

  describe('validateContactInfo', () => {
    it('should validate contact with phone only', () => {
      const contact: ContactInfo = {
        phone: '555-123-4567',
      };
      const result = validateContactInfo(contact);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate contact with all fields', () => {
      const contact: ContactInfo = {
        phone: '555-123-4567',
        email: 'test@example.com',
        website: 'https://example.com',
      };
      const result = validateContactInfo(contact);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject invalid email format', () => {
      const contact: ContactInfo = {
        phone: '555-123-4567',
        email: 'invalid-email',
      };
      const result = validateContactInfo(contact);
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Invalid email format');
    });
  });

  describe('validateResource', () => {
    it('should validate a complete resource', () => {
      const resource = {
        name: 'Community Food Bank',
        category: NeedCategory.FOOD,
        address: {
          street: '123 Main St',
          city: 'Springfield',
          state: 'IL',
          zipCode: '62701',
          country: 'USA',
        },
        contact: {
          phone: '555-123-4567',
        },
        coordinates: {
          latitude: 39.7817,
          longitude: -89.6501,
        },
      };
      const result = validateResource(resource);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject resource with missing required fields', () => {
      const resource = {
        name: '',
        category: NeedCategory.FOOD,
      };
      const result = validateResource(resource);
      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });
  });

  describe('validateResourceUpdate', () => {
    it('should validate partial resource update', () => {
      const result = validateResourceUpdate('resource-123', {
        name: 'Updated Name',
      });
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject update with empty resource ID', () => {
      const result = validateResourceUpdate('', {
        name: 'Updated Name',
      });
      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Resource ID is required for updates');
    });
  });
});
