import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { SessionManager } from '../services/session-manager';
import { ConversationEngine } from '../services/conversation-engine';
import { ResourceMatcher } from '../services/resource-matcher';
import { ResourceRepository } from '../repositories/resource-repository';
import { LocationServiceAdapter } from '../services/location-service-adapter';
import { formatResourceDisplay } from '../utils/response-formatter';
import { detectLanguage, getSystemMessage, isValidLanguage } from '../utils/language-detector';
import { NeedCategory, Coordinates, Message } from '../types';

/**
 * Chat Handler Lambda function
 * Processes user messages and returns conversational responses with resource recommendations
 */

// Initialize services (reused across warm Lambda invocations)
let sessionManager: SessionManager;
let conversationEngine: ConversationEngine;
let resourceMatcher: ResourceMatcher;
let locationService: LocationServiceAdapter;

function initializeServices() {
  if (!sessionManager) {
    sessionManager = new SessionManager();
  }
  if (!conversationEngine) {
    conversationEngine = new ConversationEngine();
  }
  if (!locationService) {
    locationService = new LocationServiceAdapter();
  }
  if (!resourceMatcher) {
    const resourceRepository = new ResourceRepository();
    resourceMatcher = new ResourceMatcher(resourceRepository, locationService);
  }
}

interface ChatRequest {
  sessionId?: string;
  message: string;
  location?: {
    latitude: number;
    longitude: number;
  };
  language?: string; // Optional language preference
}

interface ChatResponse {
  success: boolean;
  sessionId: string;
  message: string;
  resources?: any[];
  needsMoreInfo: boolean;
  error?: {
    code: string;
    message: string;
  };
}

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  console.log('Chat Handler invoked', { requestId: event.requestContext.requestId });

  try {
    // Initialize services
    initializeServices();

    // Parse request body
    if (!event.body) {
      return createErrorResponse(400, 'MISSING_BODY', 'Request body is required');
    }

    const request: ChatRequest = JSON.parse(event.body);

    // Validate request
    if (!request.message || request.message.trim() === '') {
      return createErrorResponse(400, 'INVALID_MESSAGE', 'Message is required and cannot be empty');
    }

    // Get or create session
    let sessionId = request.sessionId;
    let session;

    if (sessionId) {
      session = await sessionManager.getSession(sessionId);
      if (!session) {
        console.log('Session not found, creating new session', { sessionId });
        sessionId = await sessionManager.createSession();
        session = await sessionManager.getSession(sessionId);
      }
    } else {
      sessionId = await sessionManager.createSession();
      session = await sessionManager.getSession(sessionId);
    }

    if (!session) {
      throw new Error('Failed to create or retrieve session');
    }

    // Handle language detection and preference
    let detectedLanguage = session.language;

    // If user explicitly provides language preference, use it
    if (request.language && isValidLanguage(request.language)) {
      detectedLanguage = request.language;
      await sessionManager.updateSession(sessionId, {
        language: detectedLanguage,
      });
    } else if (!session.conversationHistory || session.conversationHistory.length === 0) {
      // For first message, detect language from the message
      detectedLanguage = detectLanguage(request.message);
      await sessionManager.updateSession(sessionId, {
        language: detectedLanguage,
      });
    }

    // Refresh session after language update
    session = await sessionManager.getSession(sessionId);

    if (!session) {
      throw new Error('Failed to retrieve session after language update');
    }

    // Update session with location if provided
    if (request.location) {
      await sessionManager.updateSession(sessionId, {
        userLocation: {
          coordinates: request.location,
        },
      });
      session = await sessionManager.getSession(sessionId);
    }

    // Add user message to conversation history
    const userMessage: Message = {
      role: 'user',
      content: request.message,
      timestamp: new Date(),
    };

    const updatedHistory = [...(session?.conversationHistory || []), userMessage];

    await sessionManager.updateSession(sessionId, {
      conversationHistory: updatedHistory,
    });

    // Refresh session after update
    session = await sessionManager.getSession(sessionId);

    if (!session) {
      throw new Error('Failed to retrieve updated session');
    }

    // Process message with conversation engine
    const conversationResponse = await conversationEngine.processMessage(
      sessionId,
      request.message,
      session
    );

    // If we need more info, return clarifying question
    if (conversationResponse.needsMoreInfo) {
      const assistantMessage: Message = {
        role: 'assistant',
        content: conversationResponse.message,
        timestamp: new Date(),
      };

      await sessionManager.updateSession(sessionId, {
        conversationHistory: [...session.conversationHistory, assistantMessage],
      });

      return createSuccessResponse({
        success: true,
        sessionId,
        message: conversationResponse.message,
        needsMoreInfo: true,
      });
    }

    // Extract intent from the latest processing
    const intent = await conversationEngine.extractIntent(request.message, session);

    // Update session with current intent
    await sessionManager.updateSession(sessionId, {
      currentIntent: intent,
    });

    // Search for resources if we have location and category
    let resources: any[] = [];
    let responseMessage = conversationResponse.message;

    if (intent.needCategory && (intent.location?.coordinates || session.userLocation?.coordinates)) {
      const userLocation = intent.location?.coordinates || session.userLocation?.coordinates;

      if (userLocation) {
        try {
          // Search for resources with initial radius
          resources = await resourceMatcher.findNearbyResources(
            userLocation as Coordinates,
            intent.needCategory as NeedCategory,
            5 // Start with 5-mile radius
          );

          // If no resources found, try expanding radius
          if (resources.length === 0) {
            resources = await resourceMatcher.expandSearchRadius(
              userLocation as Coordinates,
              intent.needCategory as NeedCategory,
              5
            );

            if (resources.length > 0) {
              const expandedMessage = getSystemMessage('expandedSearch', session.language);
              responseMessage += '\n\n' + expandedMessage;
            } else {
              const noResourcesMessage = getSystemMessage('noResourcesFound', session.language);
              responseMessage += '\n\n' + noResourcesMessage;
            }
          }

          // Format resources for display
          if (resources.length > 0) {
            const formattedResources = resources.slice(0, 5).map(resource => {
              const distance = locationService.calculateDistance(userLocation as Coordinates, resource.coordinates);
              return formatResourceDisplay(resource, distance);
            });

            const resourcesHeader = getSystemMessage('resourcesNearYou', session.language);
            responseMessage += '\n\n' + resourcesHeader + '\n\n' + 
              formattedResources.join('\n\n---\n\n');
          }
        } catch (error) {
          console.error('Error searching for resources:', error);
          const errorMessage = getSystemMessage('errorSearching', session.language);
          responseMessage += '\n\n' + errorMessage;
        }
      }
    }

    // Add assistant message to conversation history
    const assistantMessage: Message = {
      role: 'assistant',
      content: responseMessage,
      timestamp: new Date(),
    };

    await sessionManager.updateSession(sessionId, {
      conversationHistory: [...session.conversationHistory, userMessage, assistantMessage],
    });

    return createSuccessResponse({
      success: true,
      sessionId,
      message: responseMessage,
      resources: resources.slice(0, 5).map(r => ({
        id: r.id,
        name: r.name,
        address: r.address,
        distance: locationService.calculateDistance(
          (intent.location?.coordinates || session.userLocation?.coordinates) as Coordinates,
          r.coordinates
        ),
        contact: r.contact,
      })),
      needsMoreInfo: false,
    });

  } catch (error) {
    console.error('Error in chat handler:', error);
    
    // Handle AWS service errors gracefully
    const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
    
    // Try to get language from request for error messages
    let errorLanguage = 'en';
    try {
      if (event.body) {
        const request: ChatRequest = JSON.parse(event.body);
        if (request.language && isValidLanguage(request.language)) {
          errorLanguage = request.language;
        }
      }
    } catch {
      // Use default language if parsing fails
    }

    if (errorMessage.includes('Bedrock') || errorMessage.includes('DynamoDB') || errorMessage.includes('Location')) {
      const serviceErrorMsg = errorLanguage === 'es'
        ? 'Estamos experimentando dificultades técnicas. Por favor, inténtalo de nuevo en un momento.'
        : 'We\'re experiencing technical difficulties. Please try again in a moment.';
      
      return createErrorResponse(
        503,
        'SERVICE_UNAVAILABLE',
        serviceErrorMsg
      );
    }

    const generalErrorMsg = errorLanguage === 'es'
      ? 'Ocurrió un error al procesar tu solicitud. Por favor, inténtalo de nuevo.'
      : 'An error occurred while processing your request. Please try again.';

    return createErrorResponse(
      500,
      'INTERNAL_ERROR',
      generalErrorMsg
    );
  }
};

function createSuccessResponse(data: ChatResponse): APIGatewayProxyResult {
  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': true,
    },
    body: JSON.stringify(data),
  };
}

function createErrorResponse(
  statusCode: number,
  code: string,
  message: string
): APIGatewayProxyResult {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': true,
    },
    body: JSON.stringify({
      success: false,
      error: {
        code,
        message,
      },
    }),
  };
}
