import React from 'react';
import ResourceCard from './ResourceCard';
import { Resource, NeedCategory } from '../types';

/**
 * Example usage of ResourceCard component
 * 
 * This demonstrates:
 * - Resource card display with all information
 * - Map integration for location display
 * - "Get Directions" functionality
 * - Expandable details section
 */

const ExampleResourceCard: React.FC = () => {
  const exampleResource: Resource = {
    id: '1',
    name: 'Community Food Bank',
    category: NeedCategory.FOOD,
    address: {
      street: '123 Main Street',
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
      monday: { open: '9:00 AM', close: '5:00 PM' },
      tuesday: { open: '9:00 AM', close: '5:00 PM' },
      wednesday: { open: '9:00 AM', close: '5:00 PM' },
      thursday: { open: '9:00 AM', close: '5:00 PM' },
      friday: { open: '9:00 AM', close: '5:00 PM' },
      saturday: { open: '10:00 AM', close: '2:00 PM' },
    },
    contact: {
      phone: '(206) 555-1234',
      email: 'info@communityfoodbank.org',
      website: 'https://www.communityfoodbank.org',
    },
    eligibility: {
      requirements: ['Must provide proof of residence', 'Income verification required'],
      restrictions: ['Limited to once per week'],
    },
    services: [
      'Emergency food assistance',
      'Fresh produce distribution',
      'Nutrition counseling',
      'SNAP application assistance',
    ],
    languages: ['English', 'Spanish', 'Vietnamese'],
    requiresAppointment: false,
    distance: 2.3,
  };

  const exampleResourceNoRestrictions: Resource = {
    id: '2',
    name: 'Open Door Shelter',
    category: NeedCategory.HOUSING,
    address: {
      street: '456 Oak Avenue',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98102',
      country: 'USA',
    },
    coordinates: {
      latitude: 47.6205,
      longitude: -122.3493,
    },
    hours: {
      monday: { open: '24 hours', close: '24 hours' },
      tuesday: { open: '24 hours', close: '24 hours' },
      wednesday: { open: '24 hours', close: '24 hours' },
      thursday: { open: '24 hours', close: '24 hours' },
      friday: { open: '24 hours', close: '24 hours' },
      saturday: { open: '24 hours', close: '24 hours' },
      sunday: { open: '24 hours', close: '24 hours' },
    },
    contact: {
      phone: '(206) 555-5678',
      website: 'https://www.opendoorshelter.org',
    },
    eligibility: {
      requirements: [],
      restrictions: [],
    },
    services: ['Emergency shelter', 'Meals', 'Case management', 'Job placement assistance'],
    languages: ['English', 'Spanish'],
    requiresAppointment: false,
    distance: 0.8,
  };

  const exampleResourceWithAppointment: Resource = {
    id: '3',
    name: 'Mental Health Clinic',
    category: NeedCategory.MENTAL_HEALTH,
    address: {
      street: '789 Pine Street',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98103',
      country: 'USA',
    },
    coordinates: {
      latitude: 47.6587,
      longitude: -122.3126,
    },
    hours: {
      monday: { open: '8:00 AM', close: '6:00 PM' },
      tuesday: { open: '8:00 AM', close: '6:00 PM' },
      wednesday: { open: '8:00 AM', close: '6:00 PM' },
      thursday: { open: '8:00 AM', close: '6:00 PM' },
      friday: { open: '8:00 AM', close: '4:00 PM' },
    },
    contact: {
      phone: '(206) 555-9012',
      email: 'appointments@mentalhealthclinic.org',
      website: 'https://www.mentalhealthclinic.org',
    },
    eligibility: {
      requirements: ['Must be 18 years or older', 'Insurance or sliding scale payment'],
      restrictions: [],
    },
    services: [
      'Individual therapy',
      'Group therapy',
      'Crisis intervention',
      'Medication management',
    ],
    languages: ['English', 'Spanish', 'Mandarin'],
    requiresAppointment: true,
    distance: 4.5,
  };

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '20px' }}>
      <h1>Resource Card Examples</h1>

      <h2>Example 1: Food Bank with Eligibility Requirements</h2>
      <ResourceCard resource={exampleResource} />

      <h2>Example 2: Shelter with No Restrictions</h2>
      <ResourceCard resource={exampleResourceNoRestrictions} />

      <h2>Example 3: Mental Health Clinic (Appointment Required)</h2>
      <ResourceCard resource={exampleResourceWithAppointment} />
    </div>
  );
};

export default ExampleResourceCard;
