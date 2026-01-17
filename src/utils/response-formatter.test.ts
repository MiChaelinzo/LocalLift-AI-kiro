import {
  formatResourceDisplay,
  formatEligibilityInfo,
  formatNextSteps,
  formatAppointmentInfo,
} from './response-formatter';
import { Resource, NeedCategory, EligibilityRequirements } from '../types';

describe('Response Formatter', () => {
  const mockResource: Resource = {
    id: 'resource-1',
    name: 'Community Food Bank',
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
      monday: { open: '9:00 AM', close: '5:00 PM' },
      tuesday: { open: '9:00 AM', close: '5:00 PM' },
      wednesday: { open: '9:00 AM', close: '5:00 PM' },
    },
    contact: {
      phone: '555-1234',
      email: 'info@foodbank.org',
      website: 'https://foodbank.org',
    },
    eligibility: {
      requirements: ['Photo ID', 'Proof of residence'],
      restrictions: ['Must be county resident'],
    },
    services: ['Food distribution', 'Meal programs'],
    languages: ['en', 'es'],
    partnerId: 'partner-1',
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  };

  describe('formatResourceDisplay', () => {
    it('should include all required fields', () => {
      const result = formatResourceDisplay(mockResource, 2.5);

      expect(result).toContain('Community Food Bank');
      expect(result).toContain('123 Main St, Springfield, IL 62701');
      expect(result).toContain('Distance: 2.5 miles');
      expect(result).toContain('Hours:');
      expect(result).toContain('Contact: 555-1234');
      expect(result).toContain('Eligibility:');
    });

    it('should work without distance', () => {
      const result = formatResourceDisplay(mockResource);

      expect(result).toContain('Community Food Bank');
      expect(result).not.toContain('Distance:');
    });

    it('should include appointment info when required', () => {
      const resourceWithAppt = { ...mockResource, requiresAppointment: true };
      const result = formatResourceDisplay(resourceWithAppt);

      expect(result).toContain('Appointment Required');
      expect(result).toContain('555-1234');
    });

    it('should not include appointment info when not required', () => {
      const resourceNoAppt = { ...mockResource, requiresAppointment: false };
      const result = formatResourceDisplay(resourceNoAppt);

      expect(result).not.toContain('Appointment Required');
    });
  });

  describe('formatEligibilityInfo', () => {
    it('should format requirements and restrictions', () => {
      const eligibility: EligibilityRequirements = {
        requirements: ['Photo ID', 'Proof of residence'],
        restrictions: ['Must be county resident'],
      };

      const result = formatEligibilityInfo(eligibility);

      expect(result).toContain('Requirements: Photo ID, Proof of residence');
      expect(result).toContain('Restrictions: Must be county resident');
    });

    it('should indicate no restrictions when empty', () => {
      const eligibility: EligibilityRequirements = {
        requirements: [],
        restrictions: [],
      };

      const result = formatEligibilityInfo(eligibility);

      expect(result).toBe('No eligibility restrictions');
    });

    it('should indicate no restrictions when null', () => {
      const result = formatEligibilityInfo(null as any);

      expect(result).toBe('No eligibility restrictions');
    });

    it('should handle only requirements', () => {
      const eligibility: EligibilityRequirements = {
        requirements: ['Photo ID'],
        restrictions: [],
      };

      const result = formatEligibilityInfo(eligibility);

      expect(result).toContain('Requirements: Photo ID');
      expect(result).not.toContain('Restrictions:');
    });

    it('should handle only restrictions', () => {
      const eligibility: EligibilityRequirements = {
        requirements: [],
        restrictions: ['Age 18+'],
      };

      const result = formatEligibilityInfo(eligibility);

      expect(result).toContain('Restrictions: Age 18+');
      expect(result).not.toContain('Requirements:');
    });
  });

  describe('formatNextSteps', () => {
    it('should provide actionable steps for walk-in resources', () => {
      const resource = { ...mockResource, requiresAppointment: false };
      const result = formatNextSteps(resource);

      expect(result).toContain('1. Visit the location');
      expect(result).toContain('123 Main St, Springfield, IL 62701');
      expect(result).toContain('2. Bring required documents');
      expect(result).toContain('3. Get directions');
    });

    it('should provide appointment steps when required', () => {
      const resource = { ...mockResource, requiresAppointment: true };
      const result = formatNextSteps(resource);

      expect(result).toContain('1. Call 555-1234 to schedule an appointment');
      expect(result).toContain('2. Bring required documents');
      expect(result).toContain('3. Get directions');
    });

    it('should skip document step when no eligibility requirements', () => {
      const resource = {
        ...mockResource,
        requiresAppointment: false,
        eligibility: { requirements: [], restrictions: [] },
      };
      const result = formatNextSteps(resource);

      expect(result).toContain('1. Visit the location');
      expect(result).toContain('2. Get directions');
      expect(result).not.toContain('Bring required documents');
    });

    it('should always include at least one actionable step', () => {
      const resource = {
        ...mockResource,
        eligibility: { requirements: [], restrictions: [] },
      };
      const result = formatNextSteps(resource);

      expect(result.length).toBeGreaterThan(0);
      expect(result).toMatch(/\d+\./); // Should contain numbered steps
    });
  });

  describe('formatAppointmentInfo', () => {
    it('should return appointment message when required', () => {
      const resource = { ...mockResource, requiresAppointment: true };
      const result = formatAppointmentInfo(resource);

      expect(result).toContain('Appointment Required');
      expect(result).toContain('555-1234');
    });

    it('should return empty string when not required', () => {
      const resource = { ...mockResource, requiresAppointment: false };
      const result = formatAppointmentInfo(resource);

      expect(result).toBe('');
    });

    it('should return empty string when undefined', () => {
      const resource = { ...mockResource };
      delete resource.requiresAppointment;
      const result = formatAppointmentInfo(resource);

      expect(result).toBe('');
    });
  });
});
