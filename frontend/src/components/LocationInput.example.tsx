import React, { useState } from 'react';
import LocationInput from './LocationInput';
import { Location } from '../types';

/**
 * Example usage of the LocationInput component
 * 
 * This component demonstrates how to integrate location input handling
 * into your application. It shows:
 * 1. Browser geolocation API integration
 * 2. Manual address entry option
 * 3. Current location display
 */
const LocationInputExample: React.FC = () => {
  const [userLocation, setUserLocation] = useState<Location | undefined>();

  const handleLocationChange = (location: Location) => {
    console.log('Location updated:', location);
    setUserLocation(location);
    
    // Here you would typically:
    // 1. Store the location in your app state
    // 2. Send it to your backend API
    // 3. Use it for resource searches
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '600px', margin: '0 auto' }}>
      <h2>Location Input Example</h2>
      
      <LocationInput
        onLocationChange={handleLocationChange}
        currentLocation={userLocation}
      />

      {userLocation && (
        <div style={{ marginTop: '2rem', padding: '1rem', background: '#e9ecef', borderRadius: '8px' }}>
          <h3>Current Location Data:</h3>
          <pre style={{ fontSize: '0.875rem', overflow: 'auto' }}>
            {JSON.stringify(userLocation, null, 2)}
          </pre>
        </div>
      )}

      <div style={{ marginTop: '2rem', padding: '1rem', background: '#f8f9fa', borderRadius: '8px' }}>
        <h3>Features:</h3>
        <ul>
          <li>✅ Browser geolocation API integration</li>
          <li>✅ Automatic location request on mount</li>
          <li>✅ Manual address entry fallback</li>
          <li>✅ Current location display</li>
          <li>✅ Error handling for permission denied, unavailable, timeout</li>
          <li>✅ Toggle between browser location and manual entry</li>
          <li>✅ Form validation for required fields</li>
          <li>✅ Responsive design</li>
        </ul>
      </div>
    </div>
  );
};

export default LocationInputExample;
