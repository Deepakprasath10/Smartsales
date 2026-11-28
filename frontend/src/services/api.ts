import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

let accessToken: string | null = null;
let unauthorizedHandler: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

apiClient.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = axios.isAxiosError(error) ? error.config?.url ?? '' : '';
    const isLoginRequest = requestUrl.includes('/auth/login');
    if (axios.isAxiosError(error) && error.response?.status === 401 && !isLoginRequest && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export interface HealthCheckResponse {
  status: string;
  databaseStatus: string;
  environment: string;
  version: string;
  timestampUtc: string;
}

export interface UserProfile {
  userId: string;
  email: string;
  fullName: string;
  roles: string[];
}

export interface AuthResponse {
  accessToken: string;
  expiresAtUtc: string;
  user: UserProfile;
}

export const healthService = {
  getStatus: async (): Promise<HealthCheckResponse> => {
    const response = await apiClient.get<HealthCheckResponse>('/health');
    return response.data;
  },
};

export const authService = {
  login: async (email: string, password: string): Promise<AuthResponse> => {
    const response = await apiClient.post<AuthResponse>('/auth/login', { email, password });
    return response.data;
  },
  me: async (): Promise<UserProfile> => {
    const response = await apiClient.get<UserProfile>('/auth/me');
    return response.data;
  },
  changePassword: async (currentPassword: string, newPassword: string): Promise<void> => {
    await apiClient.post('/auth/change-password', { currentPassword, newPassword });
  },
  logout: async (): Promise<void> => {
    await apiClient.post('/auth/logout');
  },
};

export function extractApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const problem = error.response?.data as { detail?: string; title?: string; message?: string } | undefined;
    if (problem?.detail || problem?.message || problem?.title) {
      return problem.detail || problem.message || problem.title || 'API request failed.';
    }
    if (!error.response || error.response.status >= 502) {
      return 'Cannot reach the SmartSales backend API. Please ensure the backend service is running.';
    }
    if (error.response.status === 500) {
      return 'An unexpected server error occurred. Please check the backend logs or try again.';
    }
    return error.message || 'API request failed.';
  }
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}
