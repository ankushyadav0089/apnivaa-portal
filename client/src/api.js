import axios from 'axios';
import { appConfig } from './config';

export const api = axios.create({
  baseURL: appConfig.apiBaseUrl,
  timeout: 120_000,
  headers: { Accept: 'application/json' },
});

export function getApiError(error) {
  const response = error?.response;
  if (response?.data) {
    return {
      message:
        response.data.error ||
        'Something went wrong. Please check your details and try again.',
      fields: response.data.fields || {},
      status: response.status,
    };
  }
  if (error?.code === 'ECONNABORTED') {
    return {
      message: 'The upload timed out. Check your connection and try again.',
      fields: {},
      status: 0,
    };
  }
  if (!error?.response) {
    return {
      message:
        'Could not reach the server. Check your internet connection and try again.',
      fields: {},
      status: 0,
    };
  }
  return {
    message: 'Something went wrong. Please try again.',
    fields: {},
    status: response?.status || 0,
  };
}

export function uploadProgressHandler(setProgress) {
  return (event) => {
    if (!event.total) {
      setProgress((current) => (current > 0 ? current : 10));
      return;
    }
    const percent = Math.round((event.loaded / event.total) * 100);
    setProgress(Math.min(100, Math.max(1, percent)));
  };
}
