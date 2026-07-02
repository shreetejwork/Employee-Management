import { API_BASE_URL } from "../config/api";

const getHeaders = (options = {}) => {
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  const token = localStorage.getItem("token");
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  return headers;
};

const request = (endpoint, options = {}) =>
  fetch(`${API_BASE_URL}${endpoint}`, {
    credentials: "include",
    ...options,
    headers: getHeaders(options),
  });

export const api = {
  async get(endpoint, options = {}) {
    const response = await request(endpoint, {
      method: "GET",
      ...options,
    });
    return this.handleResponse(response);
  },

  async post(endpoint, body, options = {}) {
    const response = await request(endpoint, {
      method: "POST",
      body: JSON.stringify(body),
      ...options,
    });
    return this.handleResponse(response);
  },

  async put(endpoint, body, options = {}) {
    const response = await request(endpoint, {
      method: "PUT",
      body: JSON.stringify(body),
      ...options,
    });
    return this.handleResponse(response);
  },

  async delete(endpoint, options = {}) {
    const response = await request(endpoint, {
      method: "DELETE",
      ...options,
    });
    return this.handleResponse(response);
  },

  async handleResponse(response) {
    if (response.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
      throw new Error("Unauthorized");
    }

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || "Something went wrong");
    }
    return data;
  },
};
