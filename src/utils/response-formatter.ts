import { Resource, OperatingHours, EligibilityRequirements, ContactInfo, Address } from '../types';

/**
 * Formats a resource for display with all required fields
 * Requirements: 2.3, 3.1, 4.2
 */
export function formatResourceDisplay(resource: Resource, distanceMiles?: number): string {
  const parts: string[] = [];

  // Name
  parts.push(`**${resource.name}**`);

  // Address
  parts.push(`Address: ${formatAddress(resource.address)}`);

  // Distance (if provided)
  if (distanceMiles !== undefined) {
    parts.push(`Distance: ${distanceMiles.toFixed(1)} miles`);
  }

  // Hours of operation
  parts.push(`Hours: ${formatOperatingHours(resource.hours)}`);

  // Contact information
  parts.push(`Contact: ${formatContactInfo(resource.contact)}`);

  // Eligibility
  parts.push(`Eligibility: ${formatEligibilityInfo(resource.eligibility)}`);

  // Appointment information (conditional)
  if (resource.requiresAppointment) {
    parts.push(formatAppointmentInfo(resource));
  }

  return parts.join('\n');
}

/**
 * Formats eligibility information with no-restriction indication
 * Requirements: 3.4
 */
export function formatEligibilityInfo(eligibility: EligibilityRequirements): string {
  if (!eligibility || (eligibility.requirements.length === 0 && eligibility.restrictions.length === 0)) {
    return 'No eligibility restrictions';
  }

  const parts: string[] = [];

  if (eligibility.requirements.length > 0) {
    parts.push(`Requirements: ${eligibility.requirements.join(', ')}`);
  }

  if (eligibility.restrictions.length > 0) {
    parts.push(`Restrictions: ${eligibility.restrictions.join(', ')}`);
  }

  return parts.join('; ');
}

/**
 * Formats next steps for actionable guidance
 * Requirements: 4.1
 */
export function formatNextSteps(resource: Resource): string {
  const steps: string[] = [];

  // Step 1: Contact or visit
  if (resource.requiresAppointment) {
    steps.push(`1. Call ${resource.contact.phone} to schedule an appointment`);
  } else {
    steps.push(`1. Visit the location at ${formatAddress(resource.address)} during operating hours`);
  }

  // Step 2: Prepare documents (if eligibility requirements exist)
  if (resource.eligibility && resource.eligibility.requirements.length > 0) {
    steps.push(`2. Bring required documents: ${resource.eligibility.requirements.join(', ')}`);
  }

  // Step 3: Get directions
  steps.push(`${steps.length + 1}. Get directions to the location`);

  return steps.join('\n');
}

/**
 * Formats appointment information for conditional display
 * Requirements: 4.3
 */
export function formatAppointmentInfo(resource: Resource): string {
  if (!resource.requiresAppointment) {
    return '';
  }

  return `⚠️ Appointment Required: Please call ${resource.contact.phone} to schedule an appointment before visiting.`;
}

/**
 * Helper function to format an address
 */
function formatAddress(address: Address): string {
  return `${address.street}, ${address.city}, ${address.state} ${address.zipCode}`;
}

/**
 * Helper function to format operating hours
 */
function formatOperatingHours(hours: OperatingHours): string {
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
  const hoursStrings: string[] = [];

  for (const day of days) {
    const dayHours = hours[day];
    if (dayHours) {
      const dayName = day.charAt(0).toUpperCase() + day.slice(1);
      hoursStrings.push(`${dayName}: ${dayHours.open} - ${dayHours.close}`);
    }
  }

  if (hoursStrings.length === 0) {
    return 'Hours not available';
  }

  return hoursStrings.join(', ');
}

/**
 * Helper function to format contact information
 */
function formatContactInfo(contact: ContactInfo): string {
  const parts: string[] = [contact.phone];

  if (contact.email) {
    parts.push(contact.email);
  }

  if (contact.website) {
    parts.push(contact.website);
  }

  return parts.join(' | ');
}
