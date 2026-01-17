import React, { useState } from 'react';
import { Resource } from '../types';
import ResourceDetails from './ResourceDetails';
import '../styles/ResourceCard.css';

interface ResourceCardProps {
  resource: Resource;
}

const ResourceCard: React.FC<ResourceCardProps> = ({ resource }) => {
  const [showDetails, setShowDetails] = useState(false);

  const formatDistance = (distance?: number) => {
    if (!distance) return '';
    return distance < 1 ? `${(distance * 5280).toFixed(0)} ft` : `${distance.toFixed(1)} mi`;
  };

  const getCategoryLabel = (category: string) => {
    return category.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (l) => l.toUpperCase());
  };

  const getDirectionsUrl = () => {
    const { coordinates } = resource;
    return `https://www.google.com/maps/dir/?api=1&destination=${coordinates.latitude},${coordinates.longitude}`;
  };

  return (
    <div className="resource-card">
      <div className="resource-card-header">
        <div className="resource-info">
          <h3 className="resource-name">{resource.name}</h3>
          <span className="resource-category">{getCategoryLabel(resource.category)}</span>
        </div>
        {resource.distance && (
          <span className="resource-distance">{formatDistance(resource.distance)}</span>
        )}
      </div>

      <div className="resource-card-body">
        <div className="resource-address">
          <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <span>
            {resource.address.street}, {resource.address.city}, {resource.address.state}{' '}
            {resource.address.zipCode}
          </span>
        </div>

        <div className="resource-contact">
          <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
          <span>{resource.contact.phone}</span>
        </div>

        {resource.contact.website && (
          <div className="resource-website">
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            <a href={resource.contact.website} target="_blank" rel="noopener noreferrer">
              Visit Website
            </a>
          </div>
        )}
      </div>

      <div className="resource-card-actions">
        <button className="btn-secondary" onClick={() => setShowDetails(!showDetails)}>
          {showDetails ? 'Hide Details' : 'View Details'}
        </button>
        <a
          href={getDirectionsUrl()}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary"
        >
          Get Directions
        </a>
      </div>

      {showDetails && <ResourceDetails resource={resource} />}
    </div>
  );
};

export default ResourceCard;
