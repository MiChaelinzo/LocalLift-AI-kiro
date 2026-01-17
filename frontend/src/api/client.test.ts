// Tests for API Client
// Demonstrates testing patterns for the API client

import axios from 'axios';
import ApiClient, { ApiError } from './client';
import { NeedCategory } from '../types';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('ApiClient', () => {
  let client: ApiClient;
  let mockAxiosInstance: any;

  beforeEach(() => {
    // Clear localStorage
    localStorage.clear();

    // Setup axios mock
    mockAxiosInstance = {
      post: jest.fn(),
      get: jest.fn(),
      interceptors: {
        request: { use: jest.fn() },
        response: { use: jest.fn() },
      },
    };

    mockedAxios.create.mockReturnValue(mockAxiosInstance);

    // Create new client instance
    client = new ApiClient();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('sendMessage', () => {
    it('should send a message and return response', async () => {
      const mockResponse = {
        data: {
          success: true,
          data: {
            message: 'Hello! How can I help you?',
            sessionId: 'test-session-123',
            needsMoreInfo: false,
          },
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const result = await client.sendMessage('I need help');

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/chat', {
        message: 'I need help',
        sessionId: undefined,
        location: undefined,
        language: 'en',
      });

      expect(result.message).toBe('Hello! How can I help you?');
      expect(result.sessionId).toBe('test-session-123');
    });

    it('should include location in request', async () => {
      const mockResponse = {
        data: {
          success: true,
          data: {
            message: 'Found resources near you',
            sessionId: 'test-session-123',
            needsMoreInfo: false,
          },
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      const location = {
        coordinates: { latitude: 40.7128, longitude: -74.006 },
      };

      await client.sendMessage('I need food', location);

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/chat', {
        message: 'I need food',
        sessionId: undefined,
        location,
        language: 'en',
      });
    });

    it('should store session ID after first message', async () => {
      const mockResponse = {
        data: {
          success: true,
          data: {
            message: 'Hello!',
            sessionId: 'new-session-456',
            needsMoreInfo: false,
          },
        },
      };

      mockAxiosInstance.post.mockResolvedValue(mockResponse);

      await client.sendMessage('Hello');

      expect(client.getSessionId()).toBe('new-session-456');
      expect(localStorage.getItem('locallift_session_id')).toBe('new-session-456');
    });

    it('should throw ApiError on failure', async () => {
      mockAxiosInstance.post.mockResolvedValue({
        data: {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid message',
          },
        },
      });

      await expect(client.sendMessage('')).rejects.toThrow(ApiError);
    });
  });

  describe('searchResources', () => {
    it('should search for resources', async () => {
      const mockResources = [
        {
          id: 'resource-1',
          name: 'Food Bank',
          category: NeedCategory.FOOD,
          address: {
            street: '123 Main St',
            city: 'New York',
            state: 'NY',
            zipCode: '10001',
            country: 'USA',
          },
          coordinates: { latitude: 40.7128, longitude: -74.006 },
          hours: {},
          contact: { phone: '555-1234' },
          eligibility: { requirements: [], restrictions: [] },
          services: ['Food distribution'],
          languages: ['en', 'es'],
        },
      ];

      mockAxiosInstance.post.mockResolvedValue({
        data: {
          success: true,
          data: {
            resources: mockResources,
            totalCount: 1,
          },
        },
      });

      const location = {
        coordinates: { latitude: 40.7128, longitude: -74.006 },
      };

      const results = await client.searchResources(
        location,
        NeedCategory.FOOD,
        5
      );

      expect(results).toEqual(mockResources);
      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/resources/search', {
        location,
        category: NeedCategory.FOOD,
        radiusMiles: 5,
      });
    });
  });

  describe('getResource', () => {
    it('should fetch a specific resource', async () => {
      const mockResource = {
        id: 'resource-1',
        name: 'Food Bank',
        category: NeedCategory.FOOD,
        address: {
          street: '123 Main St',
          city: 'New York',
          state: 'NY',
          zipCode: '10001',
          country: 'USA',
        },
        coordinates: { latitude: 40.7128, longitude: -74.006 },
        hours: {},
        contact: { phone: '555-1234' },
        eligibility: { requirements: [], restrictions: [] },
        services: ['Food distribution'],
        languages: ['en', 'es'],
      };

      mockAxiosInstance.get.mockResolvedValue({
        data: {
          success: true,
          data: mockResource,
        },
      });

      const result = await client.getResource('resource-1');

      expect(result).toEqual(mockResource);
      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/resources/resource-1');
    });

    it('should throw NOT_FOUND error for missing resource', async () => {
      mockAxiosInstance.get.mockResolvedValue({
        data: {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Resource not found',
          },
        },
      });

      await expect(client.getResource('invalid-id')).rejects.toThrow(ApiError);
    });
  });

  describe('session management', () => {
    it('should load session from localStorage', () => {
      localStorage.setItem('locallift_session_id', 'stored-session-789');
      localStorage.setItem('locallift_language', 'es');

      const newClient = new ApiClient();

      expect(newClient.getSessionId()).toBe('stored-session-789');
      expect(newClient.getLanguage()).toBe('es');
    });

    it('should clear session', () => {
      localStorage.setItem('locallift_session_id', 'session-to-clear');

      client.clearSession();

      expect(client.getSessionId()).toBeNull();
      expect(localStorage.getItem('locallift_session_id')).toBeNull();
    });

    it('should end session on server', async () => {
      // Set up a session
      localStorage.setItem('locallift_session_id', 'session-to-end');
      const clientWithSession = new ApiClient();

      mockAxiosInstance.post.mockResolvedValue({ data: { success: true } });

      await clientWithSession.endSession();

      expect(mockAxiosInstance.post).toHaveBeenCalledWith('/session/end', {
        sessionId: 'session-to-end',
      });
      expect(clientWithSession.getSessionId()).toBeNull();
    });
  });

  describe('language management', () => {
    it('should set and persist language', () => {
      client.setLanguage('es');

      expect(client.getLanguage()).toBe('es');
      expect(localStorage.getItem('locallift_language')).toBe('es');
    });
  });

  describe('health check', () => {
    it('should return true when API is healthy', async () => {
      mockAxiosInstance.get.mockResolvedValue({ status: 200 });

      const isHealthy = await client.healthCheck();

      expect(isHealthy).toBe(true);
      expect(mockAxiosInstance.get).toHaveBeenCalledWith('/health');
    });

    it('should return false when API is unhealthy', async () => {
      mockAxiosInstance.get.mockRejectedValue(new Error('Network error'));

      const isHealthy = await client.healthCheck();

      expect(isHealthy).toBe(false);
    });
  });
});
