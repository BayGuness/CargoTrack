import { createContext, useContext, useEffect, useState } from "react";
import axiosClient from "../api/axiosClient";

const AuthContext = createContext(null);

function loadStoredSession() {
  const token = localStorage.getItem("ct_token");
  const rawUser = localStorage.getItem("ct_user");

  if (!token || !rawUser) return null;

  try {
    const user = JSON.parse(rawUser);
    if (user.expiresAt && new Date(user.expiresAt) <= new Date()) {
      localStorage.removeItem("ct_token");
      localStorage.removeItem("ct_user");
      return null;
    }
    return { token, user };
  } catch {
    localStorage.removeItem("ct_token");
    localStorage.removeItem("ct_user");
    return null;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(loadStoredSession);

  useEffect(() => {
    const handleForcedLogout = () => setSession(null);
    window.addEventListener("ct-auth-logout", handleForcedLogout);
    return () => window.removeEventListener("ct-auth-logout", handleForcedLogout);
  }, []);

  const saveAuth = (data) => {
    const user = {
      userId: data.userId,
      fullName: data.fullName,
      email: data.email,
      role: data.role,
      expiresAt: data.expiresAt,
    };
    localStorage.setItem("ct_token", data.token);
    localStorage.setItem("ct_user", JSON.stringify(user));
    setSession({ token: data.token, user });
    return user;
  };

  const login = async (email, password) => {
    const { data } = await axiosClient.post("/Auth/login", { email, password });
    return saveAuth(data);
  };

  const register = async (fullName, email, password, role) => {
    const { data } = await axiosClient.post("/Auth/register", {
      fullName,
      email,
      password,
      role,
    });
    return saveAuth(data);
  };

  const logout = () => {
    localStorage.removeItem("ct_token");
    localStorage.removeItem("ct_user");
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token: session?.token || null,
        user: session?.user || null,
        isAuthenticated: Boolean(session?.token),
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth, AuthProvider içinde kullanılmalıdır.");
  }
  return context;
}