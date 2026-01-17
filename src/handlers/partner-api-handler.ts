import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { ResourceRepository } from '../repositories/resource-repository';
import { LocationServiceAdapter } from '../services/location-service-adapter';
import { validateResource } from '../utils/validation';
import { ResourceInput, NeedCategory } from '../types';
import { createHash, randomUUID } from 'crypto';

/**
 * Partner API Handler Lambda function
 * Provides authenticated CRUD endpoints for partner resource management
 */

// Initialize services (reused across warm Lambda invocations)
let resourceRepository: ResourceRepository;
let locationService: LocationServiceAdapter;

function initializeServices() {
  if (!resourceRepository) {
    resourceRepository = new ResourceRepository();
  }
  if (!locationService) {
    locationService = new LocationServiceAdapter();
  }
}

interface PartnerContext {
  partnerId: string;
  organizationName: string;
}

/**
 * Authenticate partner using API key from headers
 * In production, this would validate against a partners table in DynamoDB
 */
async function authenticatePartner(event: APIGatewayProxyEvent): Promise<PartnerContext | null> {
  const apiKey = event.headers['x-api-key'] || event.headers['X-API-Key'];
  const partnerId = event.headers['x-partner-id'] || event.headers['X-Partner-Id'];

  if (!apiKey || !partnerId) {
    return null;
  }

  // In production, validate API key against DynamoDB partners table
  // For now, we'll do basic validation
  // Hash the API key for comparison (in production, compare with stored hash)
  const hashedKey = createHash('sha256').update(apiKey).digest('hex');

  // TODO: Query DynamoDB partners table to validate
  // For MVP, we'll accept any non-empty key and partner ID
  if (apiKey.length > 0 && partnerId.length > 0) {
    return {
      partnerId,
      organizationName: 'Partner Organization', // Would come from DB
    };
  }

  return null;
}

/**
 * Verify that a partner owns a specific resource
 */
async function verifyResourceOwnership(
  resourceId: string,
  partnerId: string
): Promise<boolean> {
  try {
    const resource = await resourceRepository.getResource(resourceId);
    
    if (!resource) {
      return false;
    }

    return resource.partnerId === partnerId;
  } catch (error) {
    console.error('Error verifying resource ownership:', error);
    return false;
  }
}

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  console.log('Partner API Handler invoked', {
    requestId: event.requestContext.requestId,
    method: event.httpMethod,
    path: event.path,
  });

  try {
    // Initialize services
    initializeServices();

    // Authenticate partner
    const partner = await authenticatePartner(event);
    
    if (!partner) {
      return createErrorResponse(
        401,
        'UNAUTHORIZED',
        'Invalid or missing authentication credentials'
      );
    }

    // Route based on HTTP method and path
    const method = event.httpMethod;
    const pathParts = event.path.split('/').filter(p => p);

    // GET /partner/resources - List partner's resources
    if (method === 'GET' && pathParts[pathParts.length - 1] === 'resources') {
      return await handleListResources(partner);
    }

    // GET /partner/resources/{resourceId} - Get specific resource
    if (method === 'GET' && pathParts.length >= 3) {
      const resourceId = pathParts[pathParts.length - 1];
      return await handleGetResource(resourceId, partner);
    }

    // POST /partner/resources - Create new resource
    if (method === 'POST' && pathParts[pathParts.length - 1] === 'resources') {
      return await handleCreateResource(event, partner);
    }

    // PUT /partner/resources/{resourceId} - Update resource
    if (method === 'PUT' && pathParts.length >= 3) {
      const resourceId = pathParts[pathParts.length - 1];
      return await handleUpdateResource(resourceId, event, partner);
    }

    // DELETE /partner/resources/{resourceId} - Delete resource
    if (method === 'DELETE' && pathParts.length >= 3) {
      const resourceId = pathParts[pathParts.length - 1];
      return await handleDeleteResource(resourceId, partner);
    }

    return createErrorResponse(
      404,
      'NOT_FOUND',
      'Endpoint not found'
    );

  } catch (error) {
    console.error('Error in partner API handler:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
    
    if (errorMessage.includes('DynamoDB')) {
      return createErrorResponse(
        503,
        'SERVICE_UNAVAILABLE',
        'We\'re experiencing technical difficulties. Please try again in a moment.'
      );
    }

    return createErrorResponse(
      500,
      'INTERNAL_ERROR',
      'An error occurred while processing your request. Please try again.'
    );
  }
};

async function handleListResources(partner: PartnerContext): Promise<APIGatewayProxyResult> {
  try {
    // In production, query resources by partnerId using GSI
    // For MVP, we'll get all resources and filter
    const allCategories = Object.values(NeedCategory);
    const allResources = [];

    for (const category of allCategories) {
      const resources = await resourceRepository.queryByCategory(category);
      allResources.push(...resources);
    }

    const partnerResources = allResources.filter(r => r.partnerId === partner.partnerId);

    return createSuccessResponse({
      success: true,
      data: {
        resources: partnerResources,
        total: partnerResources.length,
      },
    });
  } catch (error) {
    console.error('Error listing resources:', error);
    throw error;
  }
}

async function handleGetResource(
  resourceId: string,
  partner: PartnerContext
): Promise<APIGatewayProxyResult> {
  try {
    const resource = await resourceRepository.getResource(resourceId);

    if (!resource) {
      return createErrorResponse(404, 'NOT_FOUND', 'Resource not found');
    }

    // Verify ownership
    if (resource.partnerId !== partner.partnerId) {
      return createErrorResponse(
        403,
        'FORBIDDEN',
        'You do not have permission to access this resource'
      );
    }

    return createSuccessResponse({
      success: true,
      data: { resource },
    });
  } catch (error) {
    console.error('Error getting resource:', error);
    throw error;
  }
}

async function handleCreateResource(
  event: APIGatewayProxyEvent,
  partner: PartnerContext
): Promise<APIGatewayProxyResult> {
  try {
    if (!event.body) {
      return createErrorResponse(400, 'MISSING_BODY', 'Request body is required');
    }

    const resourceInput: ResourceInput = JSON.parse(event.body);

    // Validate input
    const validation = validateResource(resourceInput);
    if (!validation.isValid) {
      return createErrorResponse(
        400,
        'VALIDATION_ERROR',
        validation.errors.join(', ')
      );
    }

    // Geocode address to get coordinates
    let coordinates;
    try {
      const addressString = `${resourceInput.address.street}, ${resourceInput.address.city}, ${resourceInput.address.state} ${resourceInput.address.zipCode}`;
      coordinates = await locationService.geocodeAddress(addressString);
    } catch (error) {
      console.error('Geocoding error:', error);
      return createErrorResponse(
        400,
        'GEOCODING_FAILED',
        'Unable to geocode the provided address. Please verify the address is correct.'
      );
    }

    // Create resource with partner ID and coordinates
    const now = new Date().toISOString();
    const resourceId = randomUUID();
    
    const resourceData = {
      id: resourceId,
      name: resourceInput.name,
      category: resourceInput.category,
      address: resourceInput.address,
      coordinates,
      hours: resourceInput.hours,
      contact: resourceInput.contact,
      eligibility: resourceInput.eligibility || { requirements: [], restrictions: [] },
      services: resourceInput.services,
      languages: resourceInput.languages,
      requiresAppointment: resourceInput.requiresAppointment,
      partnerId: partner.partnerId,
      createdAt: now,
      updatedAt: now,
    };

    await resourceRepository.createResource(resourceData);

    const createdResource = await resourceRepository.getResource(resourceId);

    return createSuccessResponse({
      success: true,
      data: {
        resourceId,
        resource: createdResource,
      },
    }, 201);
  } catch (error) {
    console.error('Error creating resource:', error);
    throw error;
  }
}

async function handleUpdateResource(
  resourceId: string,
  event: APIGatewayProxyEvent,
  partner: PartnerContext
): Promise<APIGatewayProxyResult> {
  try {
    // Verify ownership
    const isOwner = await verifyResourceOwnership(resourceId, partner.partnerId);
    
    if (!isOwner) {
      return createErrorResponse(
        403,
        'FORBIDDEN',
        'You do not have permission to update this resource'
      );
    }

    if (!event.body) {
      return createErrorResponse(400, 'MISSING_BODY', 'Request body is required');
    }

    const updates: Partial<ResourceInput> = JSON.parse(event.body);

    // If address is being updated, re-geocode
    if (updates.address) {
      try {
        const addressString = `${updates.address.street}, ${updates.address.city}, ${updates.address.state} ${updates.address.zipCode}`;
        const coordinates = await locationService.geocodeAddress(addressString);
        
        await resourceRepository.updateResource(resourceId, {
          ...updates,
          coordinates,
        });
      } catch (error) {
        console.error('Geocoding error:', error);
        return createErrorResponse(
          400,
          'GEOCODING_FAILED',
          'Unable to geocode the provided address. Please verify the address is correct.'
        );
      }
    } else {
      await resourceRepository.updateResource(resourceId, updates);
    }

    const updatedResource = await resourceRepository.getResource(resourceId);

    return createSuccessResponse({
      success: true,
      data: {
        resource: updatedResource,
      },
    });
  } catch (error) {
    console.error('Error updating resource:', error);
    throw error;
  }
}

async function handleDeleteResource(
  resourceId: string,
  partner: PartnerContext
): Promise<APIGatewayProxyResult> {
  try {
    // Verify ownership
    const isOwner = await verifyResourceOwnership(resourceId, partner.partnerId);
    
    if (!isOwner) {
      return createErrorResponse(
        403,
        'FORBIDDEN',
        'You do not have permission to delete this resource'
      );
    }

    await resourceRepository.deleteResource(resourceId);

    return createSuccessResponse({
      success: true,
      data: {
        message: 'Resource deleted successfully',
        resourceId,
      },
    });
  } catch (error) {
    console.error('Error deleting resource:', error);
    throw error;
  }
}

function createSuccessResponse(data: any, statusCode: number = 200): APIGatewayProxyResult {
  return {
    statusCode,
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
