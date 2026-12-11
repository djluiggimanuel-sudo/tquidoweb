import type { User } from '../types/domain';
import {
  apiRequest,
  getSessionUser,
  setSessionInMemory,
  updateSessionUserInMemory,
} from './apiClient';

export function getCurrentUser(): User | null {
  return getSessionUser();
}

export function logoutUser(): void {
  setSessionInMemory(null, null);
}

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
    method: 'POST',
    body: { email, password },
    useAuth: false,
  });
  setSessionInMemory(res.token, res.user);
  return res.user;
}

export async function registerFamilyAccount(params: {
  nombre: string;
  correo: string;
  telefono: string;
  password: string;
  consentAccepted: boolean;
}): Promise<User> {
  const res = await apiRequest<{ token: string; user: User }>('/api/auth/register', {
    method: 'POST',
    body: params,
    useAuth: false,
  });
  setSessionInMemory(res.token, res.user);
  return res.user;
}

export async function changeUserPassword(newPassword: string): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/auth/password', {
    method: 'POST',
    body: { newPassword },
  });
}

export async function updateUserNotificationPreferences(prefs: {
  pushEnabled: boolean;
  emailAvisos: string;
  whatsappAvisos: string;
  telefono?: string;
  nombre?: string;
}): Promise<User> {
  const res = await apiRequest<{ user: User }>('/api/auth/preferences', {
    method: 'PATCH',
    body: prefs,
  });
  updateSessionUserInMemory(res.user);
  return res.user;
}

export async function deleteAccountAndData(): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/auth/account', {
    method: 'DELETE',
  });
  setSessionInMemory(null, null);
}
