import React, { useState, useEffect } from 'react';
import { Location, Coordinates } from '../types';
import '../styles/LocationInput.css';

interface LocationInputProps {
  onLocationChange: (location: Location) => void;
  currentLocation?: Location;
}

const LocationInput: React.FC<LocationInputProps> = ({
  onLocationChange,
  currentLocation,
}) => {
  const [isManualEntry, setIsManualEntry] = useState(false);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [manualAddress, setManualAddress] = useState({
    street: '',
    city: '',
    state: '',
    zipCode: '',
    country: 'USA',
  });

  // Request browser geolocation on mount if no location is set
  useEffect(() => {
    if (!currentLocation) {
      requestBrowserLocation();
    }
  }, []);

  const requestBrowserLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser');
      setIsManualEntry(true);
      return;
    }

    setIsLoadingLocation(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coordinates: Coordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };

        const location: Location = {
          coordinates,
        };

        onLocationChange(location);
        setIsLoadingLocation(false);
      },
      (error) => {
        let errorMessage = 'Unable to retrieve your location';
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location permission denied. Please enter your address manually.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information unavailable. Please enter your address manually.';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out. Please try again or enter your address manually.';
            break;
        }

        setLocationError(errorMessage);
        setIsLoadingLocation(false);
        setIsManualEntry(true);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000, // Cache for 5 minutes
      }
    );
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!manualAddress.city || !manualAddress.state || !manualAddress.zipCode) {
      setLocationError('Please fill in at least city, state, and ZIP code');
      return;
    }

    const location: Location = {
      address: manualAddress,
    };

    onLocationChange(location);
    setLocationError(null);
  };

  const handleInputChange = (field: string, value: string) => {
    setManualAddress((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const toggleManualEntry = () => {
    setIsManualEntry(!isManualEntry);
    setLocationError(null);
  };

  const formatLocationDisplay = (): string => {
    if (!currentLocation) {
      return 'No location set';
    }

    if (currentLocation.address) {
      const { street, city, state, zipCode } = currentLocation.address;
      const parts = [street, city, state, zipCode].filter(Boolean);
      return parts.join(', ');
    }

    if (currentLocation.coordinates) {
      const { latitude, longitude } = currentLocation.coordinates;
      return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    }

    return 'Location set';
  };

  return (
    <div className="location-input">
      <div className="location-display">
        <div className="location-icon">📍</div>
        <div className="location-text">
          <span className="location-label">Current Location:</span>
          <span className="location-value">{formatLocationDisplay()}</span>
        </div>
      </div>

      {locationError && (
        <div className="location-error">
          <span className="error-icon">⚠️</span>
          <span>{locationError}</span>
        </div>
      )}

      {!isManualEntry ? (
        <div className="location-actions">
          <button
            onClick={requestBrowserLocation}
            disabled={isLoadingLocation}
            className="btn-primary"
          >
            {isLoadingLocation ? 'Getting Location...' : 'Use My Location'}
          </button>
          <button onClick={toggleManualEntry} className="btn-secondary">
            Enter Address Manually
          </button>
        </div>
      ) : (
        <div className="manual-entry">
          <form onSubmit={handleManualSubmit}>
            <div className="form-group">
              <label htmlFor="street">Street Address (Optional)</label>
              <input
                type="text"
                id="street"
                value={manualAddress.street}
                onChange={(e) => handleInputChange('street', e.target.value)}
                placeholder="123 Main St"
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="city">City *</label>
                <input
                  type="text"
                  id="city"
                  value={manualAddress.city}
                  onChange={(e) => handleInputChange('city', e.target.value)}
                  placeholder="San Francisco"
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="state">State *</label>
                <input
                  type="text"
                  id="state"
                  value={manualAddress.state}
                  onChange={(e) => handleInputChange('state', e.target.value)}
                  placeholder="CA"
                  maxLength={2}
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label htmlFor="zipCode">ZIP Code *</label>
                <input
                  type="text"
                  id="zipCode"
                  value={manualAddress.zipCode}
                  onChange={(e) => handleInputChange('zipCode', e.target.value)}
                  placeholder="94102"
                  maxLength={10}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="country">Country</label>
                <input
                  type="text"
                  id="country"
                  value={manualAddress.country}
                  onChange={(e) => handleInputChange('country', e.target.value)}
                  placeholder="USA"
                />
              </div>
            </div>

            <div className="form-actions">
              <button type="submit" className="btn-primary">
                Set Location
              </button>
              <button
                type="button"
                onClick={toggleManualEntry}
                className="btn-secondary"
              >
                Use Browser Location
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default LocationInput;
