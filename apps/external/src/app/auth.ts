import { createContext, useContext } from "react";
import type { AuthToken, ChangePasswordRequest } from "../shared/types/auth";

type AuthContextValue = {
  auth: AuthToken | null;

  isCheckingSession: boolean;

  handleLogin: (
    authToken: AuthToken,
  ) => void;

  handleLogout: () => Promise<void>;

  handleChangePassword: (
    data: ChangePasswordRequest,
  ) => Promise<void>;
};

export const AuthContext =
  createContext<AuthContextValue | null>(
    null,
  );

export function useAuth() {
  const context =
    useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth deve ser utilizado dentro de AppProviders.",
    );
  }

  return context;
}
