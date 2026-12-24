import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { apiRequest, ApiError, readAuthToken } from "@/lib/api";

export type User = {
  id: string;
  phone: string;
  name: string;
  email: string;
  loginEmail?: string;
  role: "rider" | "driver";
};

type Profile = {
  id: string;
  display_name: string;
  role: User["role"];
};

type Ctx = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  login: (user: User, token: string) => void;
  signOut: () => void;
};

const AuthCtx = createContext<Ctx | undefined>(undefined);

function clearSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("profile");
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = readAuthToken();
    if (!token) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    apiRequest<{ user: User }>("/auth/me", { signal: controller.signal })
      .then(({ user }) => {
        if (!controller.signal.aborted && readAuthToken() === token) setUser(user);
      })
      .catch((error) => {
        if (!controller.signal.aborted && readAuthToken() === token &&
            error instanceof ApiError && error.status === 401) {
          clearSession();
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const login = (user: User, token: string) => {
    localStorage.setItem("token", token);
    setUser(user);
  };

  const signOut = () => {
    clearSession();
    setUser(null);
  };

  const profile = user ? { id: user.id, display_name: user.name, role: user.role } : null;
  return (
    <AuthCtx.Provider value={{ user, profile, loading, login, signOut }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
