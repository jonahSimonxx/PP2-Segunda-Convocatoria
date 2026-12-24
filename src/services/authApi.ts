import { apiRequest } from './apiClient';
import { AuthUser, saveSession } from './authStorage';

interface LoginResponse {
  token: string;
  user: AuthUser;
}

export async function login(username: string, password: string): Promise<AuthUser> {
  const response = await apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  await saveSession(response.token, response.user);
  return response.user;
}
