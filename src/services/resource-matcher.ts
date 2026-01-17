import { Resource, NeedCategory, Coordinates, UserProfile, SEARCH_RADII } from '../types';
import { ResourceRepository } from '../repositories/resource-repository';
import { LocationServiceAdapter } from './location-service-adapter';

/**
 * ResourceMatcher finds and ranks resources based on user needs and location.
 * Implements proximity search with tiered radius expansion.
 */
export class ResourceMatcher {
  private resourceRepository: ResourceRepository;
  private locationService: LocationServiceAdapter;

  constructor(
    resourceRepository: ResourceRepository,
    locationService: LocationServiceAdapter
  ) {
    this.resourceRepository = resourceRepository;
    this.locationService = locationService;
  }

  /**
   * Finds nearby resources within a specified radius for a given category.
   * 
   * @param location - User's location coordinates
   * @param category - Need category to filter by
   * @param radiusMiles - Search radius in miles
   * @returns Promise resolving to array of resources within radius, sorted by distance
   */
  async findNearbyResources(
    location: Coordinates,
    category: NeedCategory,
    radiusMiles: number
  ): Promise<Resource[]> {
    if (!location || typeof location.latitude !== 'number' || typeof location.longitude !== 'number') {
      throw new Error('Invalid location coordinates provided');
    }

    if (radiusMiles <= 0) {
      throw new Error('Radius must be greater than 0');
    }

    // Query all resources in the category
    const allResources = await this.resourceRepository.queryByCategory(category);

    // Filter resources within the radius
    const nearbyResources = allResources.filter(resource => {
      const distance = this.locationService.calculateDistance(location, resource.coordinates);
      return distance <= radiusMiles;
    });

    // Sort by distance
    return this.rankByDistance(nearbyResources, location);
  }

  /**
   * Ranks resources by distance from user location in ascending order.
   * 
   * @param resources - Array of resources to rank
   * @param userLocation - User's location coordinates
   * @returns Array of resources sorted by distance (closest first)
   */
  rankByDistance(resources: Resource[], userLocation: Coordinates): Resource[] {
    if (!userLocation || typeof userLocation.latitude !== 'number' || typeof userLocation.longitude !== 'number') {
      throw new Error('Invalid user location coordinates provided');
    }

    // Create a copy to avoid mutating the original array
    const resourcesCopy = [...resources];

    return resourcesCopy.sort((a, b) => {
      const distanceA = this.locationService.calculateDistance(userLocation, a.coordinates);
      const distanceB = this.locationService.calculateDistance(userLocation, b.coordinates);
      return distanceA - distanceB;
    });
  }

  /**
   * Filters resources based on user eligibility criteria.
   * 
   * @param resources - Array of resources to filter
   * @param userProfile - User profile containing eligibility information
   * @returns Array of resources the user is likely eligible for
   */
  filterByEligibility(resources: Resource[], userProfile: UserProfile): Resource[] {
    // For MVP, we implement basic filtering logic
    // In production, this would involve more sophisticated matching
    
    return resources.filter(resource => {
      // If resource has no eligibility requirements, include it
      if (!resource.eligibility || 
          (resource.eligibility.requirements.length === 0 && 
           resource.eligibility.restrictions.length === 0)) {
        return true;
      }

      // For now, we'll include all resources and let the conversation engine
      // help users determine eligibility through questions
      // More sophisticated filtering would require detailed user profile data
      return true;
    });
  }

  /**
   * Expands search radius using tiered approach (5mi → 10mi → 25mi).
   * Attempts to find resources at each tier until results are found.
   * 
   * @param location - User's location coordinates
   * @param category - Need category to filter by
   * @param currentRadius - Current search radius that returned no results
   * @returns Promise resolving to array of resources at the next radius tier
   */
  async expandSearchRadius(
    location: Coordinates,
    category: NeedCategory,
    currentRadius: number
  ): Promise<Resource[]> {
    if (!location || typeof location.latitude !== 'number' || typeof location.longitude !== 'number') {
      throw new Error('Invalid location coordinates provided');
    }

    // Find the next radius tier
    const currentIndex = SEARCH_RADII.indexOf(currentRadius as typeof SEARCH_RADII[number]);
    
    // If current radius is not in our tiers or is the last tier, return empty
    if (currentIndex === -1 || currentIndex === SEARCH_RADII.length - 1) {
      return [];
    }

    // Try the next radius tier
    const nextRadius = SEARCH_RADII[currentIndex + 1];
    const resources = await this.findNearbyResources(location, category, nextRadius);

    // If still no results and not at max radius, try expanding again
    if (resources.length === 0 && currentIndex + 1 < SEARCH_RADII.length - 1) {
      return this.expandSearchRadius(location, category, nextRadius);
    }

    return resources;
  }
}

export default ResourceMatcher;
