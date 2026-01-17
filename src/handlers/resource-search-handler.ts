import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { ResourceMatcher } from '../services/resource-matcher';
import { ResourceRepository } from '../repositories/resource-repository';
import { LocationServiceAdapter } from '../services/location-service-adapter';
import { NeedCategory, Coordinates } from '../types';

/**
 * Resource Search Handler Lambda function
 * Provides standalone resource search endpoint with pagination support
 */

// Initialize services (reused across warm Lambda invocations)
let resourceMatcher: ResourceMatcher;
let locationService: LocationServiceAdapter;

function initializeServices() {
  if (!locationService) {
    locationService = new LocationServiceAdapter();
  }
  if (!resourceMatcher) {
    const resourceRepository = new ResourceRepository();
    resourceMatcher = new ResourceMatcher(resourceRepository, locationService);
  }
}

interface SearchRequest {
  latitude: number;
  longitude: number;
  category: NeedCategory;
  radius?: number;
  page?: number;
  pageSize?: number;
}

interface SearchResponse {
  success: boolean;
  data?: {
    resources: any[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  };
  error?: {
    code: string;
    message: string;
  };
}

export const handler = async (
  event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
  console.log('Resource Search Handler invoked', { requestId: event.requestContext.requestId });

  try {
    // Initialize services
    initializeServices();

    // Parse query parameters
    const queryParams = event.queryStringParameters || {};

    // Validate required parameters
    if (!queryParams.latitude || !queryParams.longitude || !queryParams.category) {
      return createErrorResponse(
        400,
        'MISSING_PARAMETERS',
        'Required parameters: latitude, longitude, category'
      );
    }

    const latitude = parseFloat(queryParams.latitude);
    const longitude = parseFloat(queryParams.longitude);
    const category = queryParams.category as NeedCategory;
    const radius = queryParams.radius ? parseFloat(queryParams.radius) : 5;
    const page = queryParams.page ? parseInt(queryParams.page, 10) : 1;
    const pageSize = queryParams.pageSize ? parseInt(queryParams.pageSize, 10) : 10;

    // Validate coordinates
    if (isNaN(latitude) || isNaN(longitude)) {
      return createErrorResponse(
        400,
        'INVALID_COORDINATES',
        'Latitude and longitude must be valid numbers'
      );
    }

    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return createErrorResponse(
        400,
        'INVALID_COORDINATES',
        'Latitude must be between -90 and 90, longitude between -180 and 180'
      );
    }

    // Validate category
    if (!Object.values(NeedCategory).includes(category)) {
      return createErrorResponse(
        400,
        'INVALID_CATEGORY',
        `Category must be one of: ${Object.values(NeedCategory).join(', ')}`
      );
    }

    // Validate radius
    if (isNaN(radius) || radius <= 0 || radius > 100) {
      return createErrorResponse(
        400,
        'INVALID_RADIUS',
        'Radius must be a number between 0 and 100 miles'
      );
    }

    // Validate pagination parameters
    if (page < 1) {
      return createErrorResponse(
        400,
        'INVALID_PAGE',
        'Page must be greater than 0'
      );
    }

    if (pageSize < 1 || pageSize > 100) {
      return createErrorResponse(
        400,
        'INVALID_PAGE_SIZE',
        'Page size must be between 1 and 100'
      );
    }

    const userLocation: Coordinates = { latitude, longitude };

    // Search for resources
    let resources = await resourceMatcher.findNearbyResources(
      userLocation,
      category,
      radius
    );

    // If no resources found, try expanding radius
    if (resources.length === 0 && radius === 5) {
      resources = await resourceMatcher.expandSearchRadius(
        userLocation,
        category,
        radius
      );
    }

    // Calculate pagination
    const total = resources.length;
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedResources = resources.slice(startIndex, endIndex);

    // Format resources with distance information
    const formattedResources = paginatedResources.map(resource => ({
      id: resource.id,
      name: resource.name,
      category: resource.category,
      address: resource.address,
      coordinates: resource.coordinates,
      distance: locationService.calculateDistance(userLocation, resource.coordinates),
      hours: resource.hours,
      contact: resource.contact,
      eligibility: resource.eligibility,
      services: resource.services,
      languages: resource.languages,
      requiresAppointment: resource.requiresAppointment,
    }));

    return createSuccessResponse({
      success: true,
      data: {
        resources: formattedResources,
        pagination: {
          page,
          pageSize,
          total,
          totalPages,
        },
      },
    });

  } catch (error) {
    console.error('Error in resource search handler:', error);
    
    // Handle AWS service errors gracefully
    const errorMessage = error instanceof Error ? error.message : 'An unexpected error occurred';
    
    if (errorMessage.includes('DynamoDB') || errorMessage.includes('Location')) {
      return createErrorResponse(
        503,
        'SERVICE_UNAVAILABLE',
        'We\'re experiencing technical difficulties. Please try again in a moment.'
      );
    }

    return createErrorResponse(
      500,
      'INTERNAL_ERROR',
      'An error occurred while searching for resources. Please try again.'
    );
  }
};

function createSuccessResponse(data: SearchResponse): APIGatewayProxyResult {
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
