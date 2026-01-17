// Core data types for LocalLift AI

// Enums
export enum NeedCategory {
  FOOD = 'FOOD',
  HOUSING = 'HOUSING',
  MENTAL_HEALTH = 'MENTAL_HEALTH',
  HEALTHCARE = 'HEALTHCARE',
  EMPLOYMENT = 'EMPLOYMENT',
}

// Constants
export const SEARCH_RADII = [5, 10, 25] as const; // miles
export const SESSION_TTL_HOURS = 1;
export const MAX_CONVERSATION_HISTORY = 20;
export const DEFAULT_LANGUAGE = 'en';
export const SUPPORTED_LANGUAGES = ['en', 'es'] as const;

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

export interface OperatingHours {
  monday?: { open: string; close: string };
  tuesday?: { open: string; close: string };
  wednesday?: { open: string; close: string };
  thursday?: { open: string; close: string };
  friday?: { open: string; close: string };
  saturday?: { open: string; close: string };
  sunday?: { open: string; close: string };
}

export interface ContactInfo {
  phone: string;
  email?: string;
  website?: string;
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
  partnerId?: string;
  requiresAppointment?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserIntent {
  needCategory: NeedCategory;
  location?: Location;
  additionalInfo: Record<string, any>;
  confidence: number;
}

export interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

export interface SessionContext {
  sessionId: string;
  conversationHistory: Message[];
  userLocation?: Location;
  currentIntent?: UserIntent;
  lastActivity: Date;
  language: string;
}

// Input types for resource creation/updates
export interface ResourceInput {
  name: string;
  category: NeedCategory;
  address: Address;
  hours: OperatingHours;
  contact: ContactInfo;
  eligibility?: EligibilityRequirements;
  services: string[];
  languages: string[];
  requiresAppointment?: boolean;
}

// User profile for eligibility filtering
export interface UserProfile {
  [key: string]: any;
}

// Credentials for partner authentication
export interface Credentials {
  apiKey: string;
  partnerId: string;
}

export interface AuthToken {
  token: string;
  expiresAt: Date;
}

// Partner data model
export interface Partner {
  partnerId: string;
  organizationName: string;
  contactEmail: string;
  apiKey: string; // Hashed
  resourceIds: string[];
  createdAt: string;
  isActive: boolean;
}

export interface ConversationResponse {
  message: string;
  resources?: Resource[];
  needsMoreInfo: boolean;
  suggestedActions?: Action[];
}

export interface Action {
  type: string;
  label: string;
  data?: any;
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface SuccessResponse<T = any> {
  success: true;
  data: T;
}

export type ApiResponse<T = any> = SuccessResponse<T> | ErrorResponse;
