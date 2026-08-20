import axios from 'axios';
import { store } from '../store';
import { updateTokens, logoutSuccess } from '../store/slices/authSlice';

const api = axios.create({
  baseURL: '/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Inject active accessToken in Bearer headers
api.interceptors.request.use(
  (config) => {
    const token = store.getState().auth.accessToken;
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response Interceptor: Handle automated token refreshes on HTTP 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Do not attempt token refresh for login/register failures
    if (
      originalRequest.url.includes('/auth/login') ||
      originalRequest.url.includes('/auth/register')
    ) {
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers['Authorization'] = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const currentRefreshToken = store.getState().auth.refreshToken;
        if (!currentRefreshToken) {
          throw new Error('Refresh token not present in client state');
        }

        // Call the backend rotation endpoint (using pure axios to bypass interceptor loop)
        const res = await axios.post('/api/v1/auth/refresh', {
          refreshToken: currentRefreshToken,
        });

        // Backend response format: res.data.data.tokens = { accessToken, refreshToken }
        const tokens = res.data?.data?.tokens;
        if (!tokens || !tokens.accessToken || !tokens.refreshToken) {
          throw new Error('Token refresh response format invalid');
        }

        // Save new tokens in Redux & LocalStorage
        store.dispatch(updateTokens({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        }));

        // Execute queued requests with the updated token
        processQueue(null, tokens.accessToken);

        // Retry original request
        originalRequest.headers['Authorization'] = `Bearer ${tokens.accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Force logout on token expiry / refresh failure
        store.dispatch(logoutSuccess());
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
