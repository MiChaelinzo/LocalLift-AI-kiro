#!/usr/bin/env ts-node

/**
 * Seed Initial Resource Data
 * This script creates sample resources for testing the LocalLift AI system
 */

import { ResourceRepository } from '../src/repositories/resource-repository';
import { LocationServiceAdapter } from '../src/services/location-service-adapter';
import { NeedCategory } from '../src/types';
import { randomUUID } from 'crypto';

const locationService = new LocationServiceAdapter();
const resourceRepository = new ResourceRepository();

interface SampleResource {
  name: string;
  category: NeedCategory;
  address: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
  };
  hours: {
    monday?: { open: string; close: string };
    tuesday?: { open: string; close: string };
    wednesday?: { open: string; close: string };
    thursday?: { open: string; close: string };
    friday?: { open: string; close: string };
    saturday?: { open: string; close: string };
    sunday?: { open: string; close: string };
  };
  contact: {
    phone: string;
    email?: string;
    website?: string;
  };
  eligibility?: {
    requirements: string[];
    restrictions: string[];
  };
  services: string[];
  languages: string[];
  requiresAppointment?: boolean;
}

const sampleResources: SampleResource[] = [
  // Food Resources
  {
    name: 'Community Food Bank',
    category: NeedCategory.FOOD,
    address: {
      street: '123 Main Street',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98101',
    },
    hours: {
      monday: { open: '09:00', close: '17:00' },
      tuesday: { open: '09:00', close: '17:00' },
      wednesday: { open: '09:00', close: '17:00' },
      thursday: { open: '09:00', close: '17:00' },
      friday: { open: '09:00', close: '17:00' },
    },
    contact: {
      phone: '(206) 555-0100',
      email: 'info@communityfoodbank.org',
      website: 'https://communityfoodbank.org',
    },
    eligibility: {
      requirements: [],
      restrictions: [],
    },
    services: ['Food distribution', 'Emergency food boxes', 'Nutrition education'],
    languages: ['English', 'Spanish'],
    requiresAppointment: false,
  },
  {
    name: 'Downtown Soup Kitchen',
    category: NeedCategory.FOOD,
    address: {
      street: '456 Pike Street',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98101',
    },
    hours: {
      monday: { open: '11:00', close: '14:00' },
      tuesday: { open: '11:00', close: '14:00' },
      wednesday: { open: '11:00', close: '14:00' },
      thursday: { open: '11:00', close: '14:00' },
      friday: { open: '11:00', close: '14:00' },
      saturday: { open: '11:00', close: '14:00' },
      sunday: { open: '11:00', close: '14:00' },
    },
    contact: {
      phone: '(206) 555-0101',
      website: 'https://downtownsoupkitchen.org',
    },
    eligibility: {
      requirements: [],
      restrictions: [],
    },
    services: ['Hot meals', 'Take-away meals'],
    languages: ['English', 'Spanish', 'Vietnamese'],
    requiresAppointment: false,
  },

  // Housing Resources
  {
    name: 'Safe Haven Shelter',
    category: NeedCategory.HOUSING,
    address: {
      street: '789 Broadway',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98102',
    },
    hours: {
      monday: { open: '00:00', close: '23:59' },
      tuesday: { open: '00:00', close: '23:59' },
      wednesday: { open: '00:00', close: '23:59' },
      thursday: { open: '00:00', close: '23:59' },
      friday: { open: '00:00', close: '23:59' },
      saturday: { open: '00:00', close: '23:59' },
      sunday: { open: '00:00', close: '23:59' },
    },
    contact: {
      phone: '(206) 555-0102',
      email: 'intake@safehavenshelter.org',
      website: 'https://safehavenshelter.org',
    },
    eligibility: {
      requirements: ['Must be 18 or older', 'Valid ID required'],
      restrictions: [],
    },
    services: ['Emergency shelter', 'Case management', 'Meals', 'Showers', 'Laundry'],
    languages: ['English', 'Spanish'],
    requiresAppointment: false,
  },
  {
    name: 'Family Housing Network',
    category: NeedCategory.HOUSING,
    address: {
      street: '321 University Way',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98105',
    },
    hours: {
      monday: { open: '08:00', close: '18:00' },
      tuesday: { open: '08:00', close: '18:00' },
      wednesday: { open: '08:00', close: '18:00' },
      thursday: { open: '08:00', close: '18:00' },
      friday: { open: '08:00', close: '18:00' },
    },
    contact: {
      phone: '(206) 555-0103',
      email: 'info@familyhousingnetwork.org',
      website: 'https://familyhousingnetwork.org',
    },
    eligibility: {
      requirements: ['Families with children', 'Income verification required'],
      restrictions: [],
    },
    services: ['Transitional housing', 'Housing assistance', 'Job training', 'Childcare'],
    languages: ['English', 'Spanish', 'Somali'],
    requiresAppointment: true,
  },

  // Mental Health Resources
  {
    name: 'Crisis Counseling Center',
    category: NeedCategory.MENTAL_HEALTH,
    address: {
      street: '555 5th Avenue',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98104',
    },
    hours: {
      monday: { open: '00:00', close: '23:59' },
      tuesday: { open: '00:00', close: '23:59' },
      wednesday: { open: '00:00', close: '23:59' },
      thursday: { open: '00:00', close: '23:59' },
      friday: { open: '00:00', close: '23:59' },
      saturday: { open: '00:00', close: '23:59' },
      sunday: { open: '00:00', close: '23:59' },
    },
    contact: {
      phone: '(206) 555-0104',
      email: 'crisis@counselingcenter.org',
      website: 'https://crisiscounselingcenter.org',
    },
    eligibility: {
      requirements: [],
      restrictions: [],
    },
    services: ['24/7 crisis hotline', 'Walk-in counseling', 'Suicide prevention', 'Referrals'],
    languages: ['English', 'Spanish', 'Mandarin'],
    requiresAppointment: false,
  },
  {
    name: 'Community Mental Health Clinic',
    category: NeedCategory.MENTAL_HEALTH,
    address: {
      street: '888 Olive Way',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98101',
    },
    hours: {
      monday: { open: '08:00', close: '20:00' },
      tuesday: { open: '08:00', close: '20:00' },
      wednesday: { open: '08:00', close: '20:00' },
      thursday: { open: '08:00', close: '20:00' },
      friday: { open: '08:00', close: '17:00' },
    },
    contact: {
      phone: '(206) 555-0105',
      email: 'appointments@cmhclinic.org',
      website: 'https://cmhclinic.org',
    },
    eligibility: {
      requirements: ['Sliding scale fees based on income'],
      restrictions: [],
    },
    services: ['Individual therapy', 'Group therapy', 'Medication management', 'Psychiatric services'],
    languages: ['English', 'Spanish', 'Korean'],
    requiresAppointment: true,
  },

  // Healthcare Resources
  {
    name: 'Free Health Clinic',
    category: NeedCategory.HEALTHCARE,
    address: {
      street: '999 Madison Street',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98104',
    },
    hours: {
      monday: { open: '09:00', close: '17:00' },
      wednesday: { open: '09:00', close: '17:00' },
      friday: { open: '09:00', close: '17:00' },
    },
    contact: {
      phone: '(206) 555-0106',
      email: 'info@freehealthclinic.org',
      website: 'https://freehealthclinic.org',
    },
    eligibility: {
      requirements: ['Uninsured or underinsured', 'Income verification'],
      restrictions: [],
    },
    services: ['Primary care', 'Dental services', 'Vision care', 'Prescription assistance'],
    languages: ['English', 'Spanish', 'Vietnamese', 'Tagalog'],
    requiresAppointment: true,
  },

  // Employment Resources
  {
    name: 'WorkSource Seattle',
    category: NeedCategory.EMPLOYMENT,
    address: {
      street: '2003 Western Avenue',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98121',
    },
    hours: {
      monday: { open: '08:30', close: '17:00' },
      tuesday: { open: '08:30', close: '17:00' },
      wednesday: { open: '08:30', close: '17:00' },
      thursday: { open: '08:30', close: '17:00' },
      friday: { open: '08:30', close: '17:00' },
    },
    contact: {
      phone: '(206) 555-0107',
      email: 'info@worksourceseattle.org',
      website: 'https://worksourceseattle.org',
    },
    eligibility: {
      requirements: [],
      restrictions: [],
    },
    services: ['Job search assistance', 'Resume writing', 'Interview preparation', 'Computer access', 'Training programs'],
    languages: ['English', 'Spanish', 'Somali', 'Vietnamese'],
    requiresAppointment: false,
  },
  {
    name: 'Career Development Center',
    category: NeedCategory.EMPLOYMENT,
    address: {
      street: '1234 4th Avenue',
      city: 'Seattle',
      state: 'WA',
      zipCode: '98101',
    },
    hours: {
      monday: { open: '09:00', close: '18:00' },
      tuesday: { open: '09:00', close: '18:00' },
      wednesday: { open: '09:00', close: '18:00' },
      thursday: { open: '09:00', close: '18:00' },
      friday: { open: '09:00', close: '17:00' },
    },
    contact: {
      phone: '(206) 555-0108',
      email: 'info@careerdevelopment.org',
      website: 'https://careerdevelopment.org',
    },
    eligibility: {
      requirements: [],
      restrictions: [],
    },
    services: ['Career counseling', 'Skills assessment', 'Job placement', 'Professional development workshops'],
    languages: ['English', 'Spanish', 'Mandarin'],
    requiresAppointment: true,
  },
];

async function seedResources() {
  console.log('========================================');
  console.log('LocalLift AI - Seeding Resource Data');
  console.log('========================================\n');

  let successCount = 0;
  let errorCount = 0;

  for (const resource of sampleResources) {
    try {
      console.log(`Creating resource: ${resource.name}...`);

      // Geocode address
      const addressString = `${resource.address.street}, ${resource.address.city}, ${resource.address.state} ${resource.address.zipCode}`;
      console.log(`  Geocoding address: ${addressString}`);
      
      const coordinates = await locationService.geocodeAddress(addressString);
      console.log(`  Coordinates: ${coordinates.latitude}, ${coordinates.longitude}`);

      // Create resource
      const now = new Date().toISOString();
      const resourceData = {
        id: randomUUID(),
        ...resource,
        coordinates,
        eligibility: resource.eligibility || { requirements: [], restrictions: [] },
        requiresAppointment: resource.requiresAppointment || false,
        partnerId: 'seed-partner-001',
        createdAt: now,
        updatedAt: now,
      };

      await resourceRepository.createResource(resourceData);
      console.log(`  ✓ Created successfully\n`);
      successCount++;

    } catch (error) {
      console.error(`  ✗ Error creating resource: ${error}\n`);
      errorCount++;
    }
  }

  console.log('========================================');
  console.log('Seeding Complete!');
  console.log('========================================');
  console.log(`Successfully created: ${successCount} resources`);
  console.log(`Errors: ${errorCount} resources`);
  console.log('');
}

// Run the seeding script
seedResources()
  .then(() => {
    console.log('Seeding completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  });
