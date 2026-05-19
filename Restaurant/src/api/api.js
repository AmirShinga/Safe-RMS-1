import axios from 'axios';

// Dynamically set backend base URL based on current frontend origin
const getBaseUrl = () => {
  const hostname = window.location.hostname;
  const protocol = window.location.protocol;
  const port = import.meta.env.VITE_API_PORT || 5000;

  // Local development
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return `http://localhost:${port}/api`;
  }

  // Network / production (use same host)
  return `${protocol}//${hostname}:${port}/api`;
};

const api = axios.create({
  baseURL: getBaseUrl(),
  timeout: 10000, // 10 seconds timeout - prevents infinite loading
});

// Optional: Log every request (very useful for debugging stuck loading)
// Comment out in production
api.interceptors.request.use((config) => {
  console.log(`[API REQUEST] ${config.method.toUpperCase()} ${config.url}`);
  const token = localStorage.getItem('token');
  if (token) {
    config.headers['x-auth-token'] = token;
  }
  return config;
}, (error) => {
  console.error('[API REQUEST ERROR]', error);
  return Promise.reject(error);
});

// Response interceptor - handle errors globally
api.interceptors.response.use(
  (response) => {
    // Optional: log successful responses during debug
    // console.log(`[API RESPONSE] ${response.config.method.toUpperCase()} ${response.config.url} - ${response.status}`);
    return response;
  },
  (error) => {
    // Detailed error logging
    console.error('[API RESPONSE ERROR]', {
      url: error.config?.url,
      method: error.config?.method?.toUpperCase(),
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
    });

    // Handle 401 Unauthorized - auto logout
    if (error.response?.status === 401) {
      console.warn('401 Unauthorized - Logging out...');
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      localStorage.removeItem('currentUser');
      window.location.href = '/login'; // Redirect to login
    }

    // Handle network/timeout errors
    if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      console.error('Request timed out - check backend or network');
    }

    return Promise.reject(error);
  }
);

export default api;