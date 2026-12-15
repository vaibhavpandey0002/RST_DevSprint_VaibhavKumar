import axios from 'axios';

export interface ProblemDetailsPayload {
  title?: string;
  detail?: string;
  status?: number;
  errors?: Record<string, string[]>;
}

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ProblemDetailsPayload | undefined;
    if (data?.errors) {
      const firstKey = Object.keys(data.errors)[0];
      if (firstKey && data.errors[firstKey]?.length) {
        return data.errors[firstKey][0];
      }
    }
    if (data?.detail) return data.detail;
    if (data?.title) return data.title;
    if (error.message) return error.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}

export function getApiFieldErrors(error: unknown): Record<string, string> {
  const result: Record<string, string> = {};
  if (!axios.isAxiosError(error)) return result;
  const data = error.response?.data as ProblemDetailsPayload | undefined;
  if (!data?.errors) return result;

  for (const [key, msgs] of Object.entries(data.errors)) {
    if (msgs.length > 0) {
      const camelKey = key.charAt(0).toLowerCase() + key.slice(1);
      result[camelKey] = msgs[0];
    }
  }
  return result;
}
