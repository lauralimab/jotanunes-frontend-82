export type LoginRequest = {
  email: string;
  password: string;
};

export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
  newPasswordConfirmation: string;
};

export type ForgotPasswordRequest = {
  email: string;
};

export type ResetPasswordRequest = {
  email: string;
  token: string;
  newPassword: string;
  newPasswordConfirmation: string;
};

export type AuthenticatedUser = {
  id: number;
  name: string;
  email: string;
  companyId: number;
  companyCorporateName: string;
  companyCnpj: string;
  mustChangePassword: boolean;
  lastAccessAt: string | null;
};

export type AuthToken = {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  tokenType: string;
  user: AuthenticatedUser;
};