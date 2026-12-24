import React, { createContext } from 'react';
import { AuthUser } from '../services/authStorage';

export interface AuthContextValue {
  user: AuthUser;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = React.useContext(AuthContext);
  if (!value) {
    throw new Error('AuthContext no está disponible.');
  }
  return value;
}
