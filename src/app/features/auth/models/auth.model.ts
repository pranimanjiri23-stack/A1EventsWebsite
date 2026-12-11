export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token?: string;
  accessToken?: string;
  jwt?: string;
  username?: string;
  role?: string;
  message?: string;
}

export interface AuthUser {
  username: string;
  role?: string;
}
