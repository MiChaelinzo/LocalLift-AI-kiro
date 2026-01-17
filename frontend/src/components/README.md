# Resource Display Components

This directory contains the resource display components for LocalLift AI, implementing task 13.2 from the implementation plan.

## Components

### LocationInput

A component for handling user location input through browser geolocation API or manual address entry.

**Features:**
- Browser geolocation API integration with automatic request on mount
- Manual address entry form as fallback
- Current location display (coordinates or address)
- Error handling for permission denied, unavailable, and timeout scenarios
- Toggle between browser location and manual entry modes
- Form validation for required fields (city, state, ZIP code)
- Responsive design for mobile and desktop
- Location caching (5 minutes) to reduce API calls

**Props:**
```typescript
interface LocationInputProps {
  onLocationChange: (location: Location) => void;
  currentLocation?: Location;
}
```

**Usage:**
```tsx
import LocationInput from './components/LocationInput';
import { Location } from './types';

const [userLocation, setUserLocation] = useState<Location | undefined>();

<LocationInput
  onLocationChange={setUserLocation}
  currentLocation={userLocation}
/>
```

**Location Object:**
```typescript
interface Location {
  coordinates?: Coordinates;  // From browser geolocation
  address?: Address;          // From manual entry
}
```

**Browser Geolocation:**
- Requests high accuracy positioning
- 10-second timeout
- 5-minute cache for position data
- Handles all error cases with user-friendly messages

**Manual Address Entry:**
- Required fields: city, state, ZIP code
- Optional fields: street address, country
- Form validation before submission
- Default country: USA

### ResourceCard

The main component for displaying resource information in a card format.

**Features:**
- Displays resource name, category, and distance
- Shows address, phone, and website information
- "Get Directions" button that opens Google Maps with directions
- "View Details" button to expand/collapse detailed information
- Responsive design for mobile and desktop

**Props:**
```typescript
interface ResourceCardProps {
  resource: Resource;
}
```

**Usage:**
```tsx
import ResourceCard from './components/ResourceCard';

<ResourceCard resource={resourceData} />
```

### ResourceDetails

A detailed view component that displays comprehensive information about a resource.

**Features:**
- Hours of operation for all days of the week
- Services offered by the resource
- Eligibility requirements and restrictions
- Languages spoken at the facility
- Appointment requirements (if applicable)
- Contact information (phone and email)
- **Map integration** using OpenStreetMap for location display
- Fallback address display

**Props:**
```typescript
interface ResourceDetailsProps {
  resource: Resource;
}
```

**Usage:**
```tsx
import ResourceDetails from './components/ResourceDetails';

<ResourceDetails resource={resourceData} />
```

## Map Integration

The ResourceDetails component includes an embedded map using OpenStreetMap, which is free and doesn't require an API key. The map:

- Shows the exact location of the resource
- Displays a marker at the resource coordinates
- Provides an interactive map interface
- Includes a fallback text address below the map

**Map URL Format:**
```
https://www.openstreetmap.org/export/embed.html?bbox={bbox}&layer=mapnik&marker={lat},{lon}
```

## Get Directions Functionality

The ResourceCard component includes a "Get Directions" button that:

- Opens Google Maps in a new tab
- Pre-fills the destination with the resource's coordinates
- Allows users to get turn-by-turn directions from their current location

**Directions URL Format:**
```
https://www.google.com/maps/dir/?api=1&destination={lat},{lon}
```

## Styling

Components have associated CSS files:

- `LocationInput.css` - Styles for location input and display
- `ResourceCard.css` - Styles for the card layout and actions
- `ResourceDetails.css` - Styles for the detailed information sections

The styles include:
- Responsive design for mobile and desktop
- Accessible color contrast
- Clear visual hierarchy
- Hover states for interactive elements

## Requirements Validation

This implementation satisfies the following requirements:

**Requirement 1.3:** Location Storage
- ✅ Browser geolocation API integration
- ✅ Manual address entry option
- ✅ Current location display

**Requirement 2.3:** Resource Display Completeness
- ✅ Displays name, address, distance, hours, contact information
- ✅ Shows eligibility requirements

**Requirement 4.4:** Get Directions
- ✅ Provides "Get Directions" button
- ✅ Opens mapping service with destination pre-filled

## Example Usage

See example files for complete demonstrations:
- `LocationInput.example.tsx` - Location input with browser geolocation and manual entry
- `ResourceCard.example.tsx` - Resource cards with various configurations

## Testing

To test the LocationInput component:

1. Import the example component:
```tsx
import LocationInputExample from './components/LocationInput.example';
```

2. Render it in your app:
```tsx
<LocationInputExample />
```

3. Verify:
   - Browser geolocation request appears on mount
   - Permission grant/deny is handled correctly
   - Manual entry form validates required fields
   - Location display updates when location changes
   - Toggle between modes works correctly
   - Responsive design works on different screen sizes

To test the resource components:

1. Import the example component:
```tsx
import ExampleResourceCard from './components/ResourceCard.example';
```

2. Render it in your app:
```tsx
<ExampleResourceCard />
```

3. Verify:
   - All resource information displays correctly
   - "Get Directions" opens Google Maps
   - "View Details" expands/collapses the details section
   - Map displays the correct location
   - Responsive design works on different screen sizes
