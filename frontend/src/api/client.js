import axios from 'axios';

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 60000,
});

export function clearApiCache() {
  // No-op for backward compatibility
}

export default client;
