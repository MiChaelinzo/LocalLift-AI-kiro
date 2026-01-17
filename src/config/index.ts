// Configuration management for LocalLift AI

export const config = {
  aws: {
    region: process.env.AWS_REGION || 'us-east-1',
    accountId: process.env.AWS_ACCOUNT_ID || '',
  },
  
  dynamodb: {
    resourcesTableName: process.env.RESOURCES_TABLE_NAME || 'LocalLift-Resources',
    sessionsTableName: process.env.SESSIONS_TABLE_NAME || 'LocalLift-Sessions',
    partnersTableName: process.env.PARTNERS_TABLE_NAME || 'LocalLift-Partners',
  },
  
  bedrock: {
    modelId: process.env.BEDROCK_MODEL_ID || 'anthropic.claude-3-sonnet-20240229-v1:0',
    region: process.env.BEDROCK_REGION || 'us-east-1',
  },
  
  location: {
    placeIndex: process.env.LOCATION_PLACE_INDEX || 'LocalLiftPlaceIndex',
  },
  
  app: {
    sessionTtlHours: parseInt(process.env.SESSION_TTL_HOURS || '1', 10),
    defaultSearchRadiusMiles: parseInt(process.env.DEFAULT_SEARCH_RADIUS_MILES || '5', 10),
    maxSearchRadiusMiles: parseInt(process.env.MAX_SEARCH_RADIUS_MILES || '25', 10),
    defaultLanguage: process.env.DEFAULT_LANGUAGE || 'en',
    supportedLanguages: (process.env.SUPPORTED_LANGUAGES || 'en,es').split(','),
    searchRadii: [5, 10, 25], // miles
    maxConversationHistory: 20,
  },
  
  api: {
    gatewayUrl: process.env.API_GATEWAY_URL || '',
  },
};

export default config;
