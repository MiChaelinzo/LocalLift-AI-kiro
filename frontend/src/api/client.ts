// API Client for LocalLift AI Frontend
// Handles communication with Lambda functions via API Gateway

import axios, { AxiosInstance, AxiosError } from 'axios';
import { ChatResponse, Resource, Location, NeedCategory } from '../types';

// API Configuration
const API_BASE_URL = (import.meta as any).env?.VITE_API_ENDPOINT || 'http://localhost:3000';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const REQUEST_TIMEOUT_MS = 30000;

// Error codes
export enum ApiErrorCode {
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT = 'TIMEOUT',
  SERVER_ERROR = 'SERVER_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  NOT_FOUND = 'NOT_FOUND',
  RATE_LIMIT = 'RATE_LIMIT',
  UNKNOWN = 'UNKNOWN',
}

// Custom error class
export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message: string,
    public statusCode?: number,
    public details?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// Request/Response types
export interface ChatRequest {
  message: string;
  sessionId?: string;
  location?: Location;
  language?: string;
}

export interface ChatApiResponse {
  success: boolean;
  data?: ChatResponse & { sessionId: string };
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface ResourceSearchRequest {
  location: Location;
  category?: NeedCategory;
  radiusMiles?: number;
}

export interface ResourceSearchResponse {
  success: boolean;
  data?: {
    resources: Resource[];
    totalCount: number;
  };
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

// Session storage keys
const SESSION_ID_KEY = 'locallift_session_id';
const SESSION_LANGUAGE_KEY = 'locallift_language';

/**
 * API Client class for LocalLift AI
 * Provides methods to interact with backend Lambda functions
 */
class ApiClient {
  private axiosInstance: AxiosInstance;
  private sessionId: string | null = null;
  private language: string = 'en';

  constructor() {
    this.axiosInstance = axios.create({
      baseURL: API_BASE_URL,
      timeout: REQUEST_TIMEOUT_MS,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Load session from storage
    this.loadSession();

    // Add request interceptor
    this.axiosInstance.interceptors.request.use(
      (config) => {
        // Add session ID to headers if available
        if (this.sessionId) {
          config.headers['X-Session-Id'] = this.sessionId;
        }
        // Add language preference
        config.headers['X-Language'] = this.language;
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Add response interceptor for error handling
    this.axiosInstance.interceptors.response.use(
      (response) => response,
      (error) => this.handleResponseError(error)
    );
  }

  /**
   * Load session from localStorage
   */
  private loadSession(): void {
    try {
      const storedSessionId = localStorage.getItem(SESSION_ID_KEY);
      const storedLanguage = localStorage.getItem(SESSION_LANGUAGE_KEY);
      
      if (storedSessionId) {
        this.sessionId = storedSessionId;
      }
      if (storedLanguage) {
        this.language = storedLanguage;
      }
    } catch (error) {
      console.warn('Failed to load session from storage:', error);
    }
  }

  /**
   * Save session to localStorage
   */
  private saveSession(): void {
    try {
      if (this.sessionId) {
        localStorage.setItem(SESSION_ID_KEY, this.sessionId);
      }
      localStorage.setItem(SESSION_LANGUAGE_KEY, this.language);
    } catch (error) {
      console.warn('Failed to save session to storage:', error);
    }
  }

  /**
   * Clear session from memory and storage
   */
  public clearSession(): void {
    this.sessionId = null;
    try {
      localStorage.removeItem(SESSION_ID_KEY);
    } catch (error) {
      console.warn('Failed to clear session from storage:', error);
    }
  }

  /**
   * Set language preference
   */
  public setLanguage(language: string): void {
    this.language = language;
    this.saveSession();
  }

  /**
   * Get current language
   */
  public getLanguage(): string {
    return this.language;
  }

  /**
   * Get current session ID
   */
  public getSessionId(): string | null {
    return this.sessionId;
  }

  /**
   * Handle response errors and convert to ApiError
   */
  private handleResponseError(error: AxiosError): Promise<never> {
    if (error.response) {
      // Server responded with error status
      const status = error.response.status;
      const data = error.response.data as any;

      let code: ApiErrorCode;
      let message: string;

      switch (status) {
        case 400:
          code = ApiErrorCode.VALIDATION_ERROR;
          message = data?.error?.message || 'Invalid request';
          break;
        case 401:
        case 403:
          code = ApiErrorCode.UNAUTHORIZED;
          message = data?.error?.message || 'Unauthorized';
          break;
        case 404:
          code = ApiErrorCode.NOT_FOUND;
          message = data?.error?.message || 'Resource not found';
          break;
        case 429:
          code = ApiErrorCode.RATE_LIMIT;
          message = data?.error?.message || 'Too many requests';
          break;
        case 500:
        case 502:
        case 503:
        case 504:
          code = ApiErrorCode.SERVER_ERROR;
          message = data?.error?.message || 'Server error occurred';
          break;
        default:
          code = ApiErrorCode.UNKNOWN;
          message = data?.error?.message || 'An error occurred';
      }

      throw new ApiError(code, message, status, data?.error?.details);
    } else if (error.request) {
      // Request made but no response received
      if (error.code === 'ECONNABORTED') {
        throw new ApiError(
          ApiErrorCode.TIMEOUT,
          'Request timed out. Please try again.',
          undefined,
          { timeout: REQUEST_TIMEOUT_MS }
        );
      }
      throw new ApiError(
        ApiErrorCode.NETWORK_ERROR,
        'Network error. Please check your connection.',
        undefined,
        { originalError: error.message }
      );
    } else {
      // Error setting up request
      throw new ApiError(
        ApiErrorCode.UNKNOWN,
        error.message || 'An unexpected error occurred'
      );
    }
  }

  /**
   * Retry logic with exponential backoff
   */
  private async retryRequest<T>(
    requestFn: () => Promise<T>,
    retries: number = MAX_RETRIES
  ): Promise<T> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await requestFn();
      } catch (error) {
        lastError = error as Error;

        // Don't retry on validation errors or unauthorized
        if (
          error instanceof ApiError &&
          (error.code === ApiErrorCode.VALIDATION_ERROR ||
            error.code === ApiErrorCode.UNAUTHORIZED ||
            error.code === ApiErrorCode.NOT_FOUND)
        ) {
          throw error;
        }

        // Don't retry if this was the last attempt
        if (attempt === retries) {
          break;
        }

        // Wait before retrying (exponential backoff)
        const delay = RETRY_DELAY_MS * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw lastError;
  }

  /**
   * Send a chat message
   */
  public async sendMessage(
    message: string,
    location?: Location
  ): Promise<ChatResponse & { sessionId: string }> {
    const request: ChatRequest = {
      message,
      sessionId: this.sessionId || undefined,
      location,
      language: this.language,
    };

    const response = await this.retryRequest(async () => {
      const res = await this.axiosInstance.post<ChatApiResponse>(
        '/chat',
        request
      );
      return res.data;
    });

    if (!response.success || !response.data) {
      throw new ApiError(
        ApiErrorCode.SERVER_ERROR,
        response.error?.message || 'Failed to send message',
        undefined,
        response.error?.details
      );
    }

    // Update session ID if provided
    if (response.data.sessionId) {
      this.sessionId = response.data.sessionId;
      this.saveSession();
    }

    return response.data;
  }

  /**
   * Search for resources
   */
  public async searchResources(
    location: Location,
    category?: NeedCategory,
    radiusMiles?: number
  ): Promise<Resource[]> {
    const params: ResourceSearchRequest = {
      location,
      category,
      radiusMiles,
    };

    const response = await this.retryRequest(async () => {
      const res = await this.axiosInstance.post<ResourceSearchResponse>(
        '/resources/search',
        params
      );
      return res.data;
    });

    if (!response.success || !response.data) {
      throw new ApiError(
        ApiErrorCode.SERVER_ERROR,
        response.error?.message || 'Failed to search resources',
        undefined,
        response.error?.details
      );
    }

    return response.data.resources;
  }

  /**
   * Get a specific resource by ID
   */
  public async getResource(resourceId: string): Promise<Resource> {
    const response = await this.retryRequest(async () => {
      const res = await this.axiosInstance.get<{
        success: boolean;
        data?: Resource;
        error?: { code: string; message: string; details?: any };
      }>(`/resources/${resourceId}`);
      return res.data;
    });

    if (!response.success || !response.data) {
      throw new ApiError(
        ApiErrorCode.NOT_FOUND,
        response.error?.message || 'Resource not found',
        undefined,
        response.error?.details
      );
    }

    return response.data;
  }

  /**
   * End the current session
   */
  public async endSession(): Promise<void> {
    if (!this.sessionId) {
      return;
    }

    try {
      await this.axiosInstance.post('/session/end', {
        sessionId: this.sessionId,
      });
    } catch (error) {
      console.warn('Failed to end session on server:', error);
    } finally {
      this.clearSession();
    }
  }

  /**
   * Health check
   */
  public async healthCheck(): Promise<boolean> {
    try {
      const response = await this.axiosInstance.get('/health');
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }
}

// Export singleton instance
export const apiClient = new ApiClient();

// Export class for testing
export default ApiClient;
