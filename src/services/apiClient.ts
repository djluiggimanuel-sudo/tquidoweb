import type { User } from '../types/domain';

// Sesión y Bearer token mantenidos estrictamente en memoria de JS/React (nunca en localStorage)
let authTokenMemory: string | null = null;
let currentUserMemory: User | null = null;
const authListeners = new Set<() => void>();

export function setSessionInMemory(token: string | null, user: User | null): void {
  authTokenMemory = token;
  currentUserMemory = user;
  authListeners.forEach((cb) => cb());
}

export function updateSessionUserInMemory(user: User | null): void {
  currentUserMemory = user;
  authListeners.forEach((cb) => cb());
}

export function getSessionToken(): string | null {
  return authTokenMemory;
}

export function getSessionUser(): User | null {
  return currentUserMemory;
}

export function subscribeSession(listener: () => void): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    useAuth?: boolean;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (options.useAuth !== false && authTokenMemory) {
    headers.Authorization = `Bearer ${authTokenMemory}`;
  }

  const response = await fetch(path, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {};
    }
  }

  if (!response.ok) {
    const msg =
      typeof parsed.error === 'string'
        ? parsed.error
        : `Error de comunicación (${response.status}).`;
    throw new ApiError(response.status, msg);
  }

  return parsed as T;
}
