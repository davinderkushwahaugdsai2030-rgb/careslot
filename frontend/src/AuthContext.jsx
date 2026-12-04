import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api, { TOKEN_KEY } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const fetchMe = useCallback(async () => {
    const { data } = await api.get("/me");
    setUser(data);
    return data;
  }, []);

  // On page load, if we already have a token, find out who we are
  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    fetchMe()
      .catch(() => {
        localStorage.removeItem(TOKEN_KEY);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [fetchMe]);

  const login = async (email, password) => {
    // The login endpoint expects form fields: username=email, password
    const form = new URLSearchParams();
    form.append("username", email);
    form.append("password", password);
    const { data } = await api.post("/auth/login", form);
    localStorage.setItem(TOKEN_KEY, data.access_token);
    try {
      return await fetchMe();
    } catch (err) {
      localStorage.removeItem(TOKEN_KEY);
      throw err;
    }
  };

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export function homePathFor(user) {
  return user?.role === "doctor" ? "/dashboard" : "/doctors";
}
