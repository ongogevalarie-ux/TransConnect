
import axios from "axios";

const operatorApi = axios.create({
  baseURL: process.env.REACT_APP_API_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Attach only the operator access token.
operatorApi.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("operator_access_token");

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Refresh only the operator session.
operatorApi.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.url?.includes("auth/login/") ||
      originalRequest.url?.includes("auth/refresh/")
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    const refreshToken = localStorage.getItem(
      "operator_refresh_token"
    );

    if (!refreshToken) {
      clearOperatorSession();
      return Promise.reject(error);
    }

    try {
      const refreshUrl =
        `${operatorApi.defaults.baseURL.replace(/\/$/, "")}/auth/refresh/`;

      const response = await axios.post(refreshUrl, {
        refresh: refreshToken,
      });

      const newAccessToken = response.data.access;

      localStorage.setItem(
        "operator_access_token",
        newAccessToken
      );

      originalRequest.headers = originalRequest.headers || {};
      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return operatorApi(originalRequest);
    } catch (refreshError) {
      clearOperatorSession();
      window.dispatchEvent(
        new Event("transconnect:operator-session-expired")
      );

      return Promise.reject(refreshError);
    }
  }
);

export const clearOperatorSession = () => {
  localStorage.removeItem("operator_access_token");
  localStorage.removeItem("operator_refresh_token");
  localStorage.removeItem("operator_username");
  localStorage.removeItem("operator_profile");
};

export default operatorApi;
