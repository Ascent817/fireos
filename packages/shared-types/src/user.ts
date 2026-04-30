import { UserRank, UserRole } from './enums';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  badgeNumber?: string | null;
  rank: UserRank;
  role: UserRole;
  mfaEnabled: boolean;
  stationId?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Subset exposed in public/list contexts */
export interface UserSummary {
  id: string;
  firstName: string;
  lastName: string;
  badgeNumber?: string | null;
  rank: UserRank;
  role: UserRole;
  isActive: boolean;
}

export interface AuthTokens {
  accessToken: string;
  expiresIn: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface MfaVerifyRequest {
  totpCode: string;
  sessionToken: string;
}

export interface CreateUserRequest {
  email: string;
  firstName: string;
  lastName: string;
  badgeNumber?: string;
  rank?: UserRank;
  role?: UserRole;
  stationId?: string;
}

export interface UpdateUserRequest {
  firstName?: string;
  lastName?: string;
  badgeNumber?: string;
  rank?: UserRank;
  role?: UserRole;
  isActive?: boolean;
}
