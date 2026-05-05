import axios, { AxiosError, type AxiosInstance, type AxiosResponse } from 'axios'

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000/api/v1'

export const httpClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10_000,
})

httpClient.interceptors.request.use((config) => {
  config.headers.set('X-Request-Id', crypto.randomUUID())

  return config
})

httpClient.interceptors.response.use(
  (response: AxiosResponse) => response,
  (error: AxiosError<unknown>) => Promise.reject(error),
)

export const getErrorMessage = (error: unknown): string => {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status

    if (status) {
      return `Request failed with status ${status}.`
    }

    if (error.code === 'ECONNABORTED') {
      return 'The request timed out.'
    }
  }

  if (error instanceof Error) {
    return error.message
  }

  return 'Unexpected error.'
}
