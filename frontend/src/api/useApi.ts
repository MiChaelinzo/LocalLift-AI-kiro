// React hooks for API client
// Provides convenient hooks for using the API client in React components

import { useState, useCallback, useEffect } from 'react';
import { apiClient, ApiError } from './client';
import { Resource, Location, NeedCategory } from '../types';

/**
 * Hook for managing API loading and error states
 */
export function useApiState() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const clearError = useCallback(() => setError(null), []);

  return { isLoading, setIsLoading, error, setError, clearError };
}

/**
 * Hook for chat functionality
 */
export function useChat() {
  const [messages, setMessages] = useState<Array<{
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
    resources?: Resource[];
  }>>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const { isLoading, setIsLoading, error, setError, clearError } = useApiState();

  // Load session ID on mount
  useEffect(() => {
    const currentSessionId = apiClient.getSessionId();
    if (currentSessionId) {
      setSessionId(currentSessionId);
    }
  }, []);

  const sendMessage = useCallback(
    async (message: string, location?: Location) => {
      setIsLoading(true);
      setError(null);

      // Add user message immediately
      const userMessage = {
        role: 'user' as const,
        content: message,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);

      try {
        const response = await apiClient.sendMessage(message, location);

        // Update session ID
        if (response.sessionId) {
          setSessionId(response.sessionId);
        }

        // Add assistant response
        const assistantMessage = {
          role: 'assistant' as const,
          content: response.message,
          timestamp: new Date(),
          resources: response.resources,
        };
        setMessages((prev) => [...prev, assistantMessage]);

        return response;
      } catch (err) {
        const apiError = err as ApiError;
        setError(apiError);

        // Add error message to chat
        const errorMessage = {
          role: 'assistant' as const,
          content: `Sorry, I encountered an error: ${apiError.message}. Please try again.`,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, errorMessage]);

        throw apiError;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const endSession = useCallback(async () => {
    try {
      await apiClient.endSession();
      setSessionId(null);
      setMessages([]);
    } catch (err) {
      console.warn('Failed to end session:', err);
    }
  }, []);

  return {
    messages,
    sessionId,
    isLoading,
    error,
    sendMessage,
    clearMessages,
    clearError,
    endSession,
  };
}

/**
 * Hook for resource search
 */
export function useResourceSearch() {
  const [resources, setResources] = useState<Resource[]>([]);
  const { isLoading, setIsLoading, error, setError, clearError } = useApiState();

  const searchResources = useCallback(
    async (
      location: Location,
      category?: NeedCategory,
      radiusMiles?: number
    ) => {
      setIsLoading(true);
      setError(null);

      try {
        const results = await apiClient.searchResources(
          location,
          category,
          radiusMiles
        );
        setResources(results);
        return results;
      } catch (err) {
        const apiError = err as ApiError;
        setError(apiError);
        throw apiError;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  const clearResources = useCallback(() => {
    setResources([]);
  }, []);

  return {
    resources,
    isLoading,
    error,
    searchResources,
    clearResources,
    clearError,
  };
}

/**
 * Hook for fetching a single resource
 */
export function useResource(resourceId?: string) {
  const [resource, setResource] = useState<Resource | null>(null);
  const { isLoading, setIsLoading, error, setError, clearError } = useApiState();

  const fetchResource = useCallback(
    async (id: string) => {
      setIsLoading(true);
      setError(null);

      try {
        const result = await apiClient.getResource(id);
        setResource(result);
        return result;
      } catch (err) {
        const apiError = err as ApiError;
        setError(apiError);
        throw apiError;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Auto-fetch if resourceId provided
  useEffect(() => {
    if (resourceId) {
      fetchResource(resourceId);
    }
  }, [resourceId, fetchResource]);

  return {
    resource,
    isLoading,
    error,
    fetchResource,
    clearError,
  };
}

/**
 * Hook for language management
 */
export function useLanguage() {
  const [language, setLanguageState] = useState<string>(
    apiClient.getLanguage()
  );

  const setLanguage = useCallback((lang: string) => {
    apiClient.setLanguage(lang);
    setLanguageState(lang);
  }, []);

  return { language, setLanguage };
}

/**
 * Hook for session management
 */
export function useSession() {
  const [sessionId, setSessionId] = useState<string | null>(
    apiClient.getSessionId()
  );

  const endSession = useCallback(async () => {
    await apiClient.endSession();
    setSessionId(null);
  }, []);

  const refreshSessionId = useCallback(() => {
    setSessionId(apiClient.getSessionId());
  }, []);

  return {
    sessionId,
    endSession,
    refreshSessionId,
  };
}

/**
 * Hook for API health check
 */
export function useHealthCheck() {
  const [isHealthy, setIsHealthy] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const checkHealth = useCallback(async () => {
    setIsChecking(true);
    try {
      const healthy = await apiClient.healthCheck();
      setIsHealthy(healthy);
      return healthy;
    } catch (error) {
      setIsHealthy(false);
      return false;
    } finally {
      setIsChecking(false);
    }
  }, []);

  // Check health on mount
  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  return {
    isHealthy,
    isChecking,
    checkHealth,
  };
}
