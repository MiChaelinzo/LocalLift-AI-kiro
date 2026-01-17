import {
  Resource,
  Address,
  Coordinates,
  Location,
  ContactInfo,
  OperatingHours,
  NeedCategory,
} from '../types';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

/**
 * Validates required fields for resource creation/update
 */
export function validateResource(resource: Partial<Resource>): ValidationResult {
  const errors: string[] = [];

  // Required fields validation
  if (!resource.name || resource.name.trim() === '') {
    errors.push('Resource name is required');
  }

  if (!resource.address) {
    errors.push('Resource address is required');
  } else {
    const addressValidation = validateAddress(resource.address);
    if (!addressValidation.isValid) {
      errors.push(...addressValidation.errors);
    }
  }

  if (!resource.category) {
    errors.push('Resource category is required');
  } else if (!Object.values(NeedCategory).includes(resource.category)) {
    errors.push('Invalid resource category');
  }

  if (!resource.contact) {
    errors.push('Resource contact information is required');
  } else {
    const contactValidation = validateContactInfo(resource.contact);
    if (!contactValidation.isValid) {
      errors.push(...contactValidation.errors);
    }
  }

  // Validate coordinates if provided
  if (resource.coordinates) {
    const coordsValidation = validateCoordinates(resource.coordinates);
    if (!coordsValidation.isValid) {
      errors.push(...coordsValidation.errors);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates address format
 */
export function validateAddress(address: Partial<Address>): ValidationResult {
  const errors: string[] = [];

  if (!address.street || address.street.trim() === '') {
    errors.push('Street address is required');
  }

  if (!address.city || address.city.trim() === '') {
    errors.push('City is required');
  }

  if (!address.state || address.state.trim() === '') {
    errors.push('State is required');
  }

  if (!address.zipCode || address.zipCode.trim() === '') {
    errors.push('ZIP code is required');
  } else if (!/^\d{5}(-\d{4})?$/.test(address.zipCode)) {
    errors.push('ZIP code must be in format 12345 or 12345-6789');
  }

  if (!address.country || address.country.trim() === '') {
    errors.push('Country is required');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates coordinates (latitude/longitude)
 */
export function validateCoordinates(coords: Partial<Coordinates>): ValidationResult {
  const errors: string[] = [];

  if (coords.latitude === undefined || coords.latitude === null) {
    errors.push('Latitude is required');
  } else if (coords.latitude < -90 || coords.latitude > 90) {
    errors.push('Latitude must be between -90 and 90');
  }

  if (coords.longitude === undefined || coords.longitude === null) {
    errors.push('Longitude is required');
  } else if (coords.longitude < -180 || coords.longitude > 180) {
    errors.push('Longitude must be between -180 and 180');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates location (can have coordinates, address, or both)
 */
export function validateLocation(location: Partial<Location>): ValidationResult {
  const errors: string[] = [];

  if (!location.coordinates && !location.address) {
    errors.push('Location must have either coordinates or address');
  }

  if (location.coordinates) {
    const coordsValidation = validateCoordinates(location.coordinates);
    if (!coordsValidation.isValid) {
      errors.push(...coordsValidation.errors);
    }
  }

  if (location.address) {
    const addressValidation = validateAddress(location.address);
    if (!addressValidation.isValid) {
      errors.push(...addressValidation.errors);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates contact information
 */
export function validateContactInfo(contact: Partial<ContactInfo>): ValidationResult {
  const errors: string[] = [];

  if (!contact.phone || contact.phone.trim() === '') {
    errors.push('Phone number is required');
  } else if (!/^\+?[\d\s\-\(\)]+$/.test(contact.phone)) {
    errors.push('Phone number contains invalid characters');
  }

  if (contact.email && contact.email.trim() !== '') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
      errors.push('Invalid email format');
    }
  }

  if (contact.website && contact.website.trim() !== '') {
    try {
      new URL(contact.website);
    } catch {
      errors.push('Invalid website URL format');
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates operating hours format
 */
export function validateOperatingHours(hours: Partial<OperatingHours>): ValidationResult {
  const errors: string[] = [];
  const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;

  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;

  for (const day of days) {
    const dayHours = hours[day];
    if (dayHours) {
      if (!dayHours.open || !timeRegex.test(dayHours.open)) {
        errors.push(`Invalid opening time format for ${day} (expected HH:MM)`);
      }
      if (!dayHours.close || !timeRegex.test(dayHours.close)) {
        errors.push(`Invalid closing time format for ${day} (expected HH:MM)`);
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validates resource update input (allows partial updates)
 */
export function validateResourceUpdate(
  resourceId: string,
  updates: Partial<Resource>
): ValidationResult {
  const errors: string[] = [];

  if (!resourceId || resourceId.trim() === '') {
    errors.push('Resource ID is required for updates');
  }

  // Validate only the fields that are being updated
  if (updates.name !== undefined && updates.name.trim() === '') {
    errors.push('Resource name cannot be empty');
  }

  if (updates.category !== undefined && !Object.values(NeedCategory).includes(updates.category)) {
    errors.push('Invalid resource category');
  }

  if (updates.address !== undefined) {
    const addressValidation = validateAddress(updates.address);
    if (!addressValidation.isValid) {
      errors.push(...addressValidation.errors);
    }
  }

  if (updates.coordinates !== undefined) {
    const coordsValidation = validateCoordinates(updates.coordinates);
    if (!coordsValidation.isValid) {
      errors.push(...coordsValidation.errors);
    }
  }

  if (updates.contact !== undefined) {
    const contactValidation = validateContactInfo(updates.contact);
    if (!contactValidation.isValid) {
      errors.push(...contactValidation.errors);
    }
  }

  if (updates.hours !== undefined) {
    const hoursValidation = validateOperatingHours(updates.hours);
    if (!hoursValidation.isValid) {
      errors.push(...hoursValidation.errors);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}
