import React from 'react';
import { Resource } from '../types';
import '../styles/ResourceDetails.css';

interface ResourceDetailsProps {
  resource: Resource;
}

const ResourceDetails: React.FC<ResourceDetailsProps> = ({ resource }) => {
  const formatHours = () => {
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const dayLabels = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    
    return days.map((day, index) => {
      const hours = resource.hours[day as keyof typeof resource.hours];
      return (
        <div key={day} className="hours-row">
          <span className="day-label">{dayLabels[index]}</span>
          <span className="hours-value">
            {hours ? `${hours.open} - ${hours.close}` : 'Closed'}
          </span>
        </div>
      );
    });
  };

  const hasEligibilityInfo = 
    resource.eligibility.requirements.length > 0 || 
    resource.eligibility.restrictions.length > 0;

  return (
    <div className="resource-details">
      {/* Hours of Operation */}
      <div className="details-section">
        <h4 className="section-title">Hours of Operation</h4>
        <div className="hours-list">{formatHours()}</div>
      </div>

      {/* Services */}
      {resource.services.length > 0 && (
        <div className="details-section">
          <h4 className="section-title">Services Offered</h4>
          <ul className="services-list">
            {resource.services.map((service, index) => (
              <li key={index}>{service}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Eligibility Information */}
      <div className="details-section">
        <h4 className="section-title">Eligibility Information</h4>
        {!hasEligibilityInfo ? (
          <p className="no-restrictions">No eligibility restrictions</p>
        ) : (
          <>
            {resource.eligibility.requirements.length > 0 && (
              <div className="eligibility-subsection">
                <h5>Requirements:</h5>
                <ul className="eligibility-list">
                  {resource.eligibility.requirements.map((req, index) => (
                    <li key={index}>{req}</li>
                  ))}
                </ul>
              </div>
            )}
            {resource.eligibility.restrictions.length > 0 && (
              <div className="eligibility-subsection">
                <h5>Restrictions:</h5>
                <ul className="eligibility-list">
                  {resource.eligibility.restrictions.map((restriction, index) => (
                    <li key={index}>{restriction}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>

      {/* Languages Spoken */}
      {resource.languages.length > 0 && (
        <div className="details-section">
          <h4 className="section-title">Languages Spoken</h4>
          <div className="languages-list">
            {resource.languages.map((language, index) => (
              <span key={index} className="language-tag">
                {language}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Appointment Information */}
      {resource.requiresAppointment && (
        <div className="details-section appointment-notice">
          <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <p>
            <strong>Appointment Required:</strong> Please call ahead to schedule an appointment.
          </p>
        </div>
      )}

      {/* Contact Information */}
      <div className="details-section">
        <h4 className="section-title">Contact Information</h4>
        <div className="contact-details">
          <div className="contact-item">
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
            <a href={`tel:${resource.contact.phone}`}>{resource.contact.phone}</a>
          </div>
          {resource.contact.email && (
            <div className="contact-item">
              <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                <polyline points="22,6 12,13 2,6" />
              </svg>
              <a href={`mailto:${resource.contact.email}`}>{resource.contact.email}</a>
            </div>
          )}
        </div>
      </div>

      {/* Map Integration */}
      <div className="details-section">
        <h4 className="section-title">Location</h4>
        <div className="map-container">
          <iframe
            title={`Map showing location of ${resource.name}`}
            width="100%"
            height="300"
            frameBorder="0"
            style={{ border: 0 }}
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${resource.coordinates.longitude - 0.01},${resource.coordinates.latitude - 0.01},${resource.coordinates.longitude + 0.01},${resource.coordinates.latitude + 0.01}&layer=mapnik&marker=${resource.coordinates.latitude},${resource.coordinates.longitude}`}
            allowFullScreen
          />
          <p className="map-fallback">
            Location: {resource.address.street}, {resource.address.city}, {resource.address.state}{' '}
            {resource.address.zipCode}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ResourceDetails;
