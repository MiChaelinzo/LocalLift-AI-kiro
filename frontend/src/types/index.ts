// Frontend types for LocalLift AI

export enum NeedCategory {
  FOOD = 'FOOD',
  HOUSING = 'HOUSING',
  MENTAL_HEALTH = 'MENTAL_HEALTH',
  HEALTHCARE = 'HEALTHCARE',
  EMPLOYMENT = 'EMPLOYMENT',
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Address {
  street: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
}

export interface Location {
  coordinates?: Coordinates;
  address?: Address;
}

export interface ContactInfo {
  phone: string;
  email?: string;
  website?: string;
}

export interface OperatingHours {
  monday?: { open: string; close: string };
  tuesday?: { open: string; close: string };
  wednesday?: { open: string; close: string };
  thursday?: { open: string; close: string };
  friday?: { open: string; close: string };
  saturday?: { open: string; close: string };
  sunday?: { open: string; close: string };
}

export interface EligibilityRequirements {
  requirements: string[];
  restrictions: string[];
}

export interface Resource {
  id: string;
  name: string;
  category: NeedCategory;
  address: Address;
  coordinates: Coordinates;
  hours: OperatingHours;
  contact: ContactInfo;
  eligibility: EligibilityRequirements;
  services: string[];
  languages: string[];
  requiresAppointment?: boolean;
  distance?: number;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  resources?: Resource[];
}

export interface Action {
  type: string;
  label: string;
  data?: any;
}

export interface ChatResponse {
  message: string;
  resources?: Resource[];
  needsMoreInfo: boolean;
  suggestedActions?: Action[];
}

export interface SessionInfo {
  sessionId: string;
  language: string;
}
