import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5146";

const axiosClient = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("ct_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthRequest =
      error.config?.url?.includes("/Auth/login") ||
      error.config?.url?.includes("/Auth/register");

    if (error.response?.status === 401 && !isAuthRequest) {
      localStorage.removeItem("ct_token");
      localStorage.removeItem("ct_user");
      window.dispatchEvent(new Event("ct-auth-logout"));
    }

    return Promise.reject(error);
  }
);

export default axiosClient;