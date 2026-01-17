// API module exports

export { apiClient, ApiError, ApiErrorCode } from './client';
export type {
  ChatRequest,
  ChatApiResponse,
  ResourceSearchRequest,
  ResourceSearchResponse,
} from './client';

export {
  useChat,
  useResourceSearch,
  useResource,
  useLanguage,
  useSession,
  useHealthCheck,
  useApiState,
} from './useApi';
