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

const baseUrl = API_BASE_URL.replace(/\/$/, "");

const request = (endpoint, options = {}) =>
  fetch(`${baseUrl}${endpoint}`, {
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

    const responseText = await response.text();
    let data = null;

    if (responseText) {
      try {
        data = JSON.parse(responseText);
      } catch {
        if (response.ok) {
          throw new Error("The server returned an invalid response. Please try again.");
        }
      }
    }

    if (!response.ok) {
      if ([502, 503, 504].includes(response.status)) {
        throw new Error(
          "The backend is unavailable. Start the backend and check its database connection.",
        );
      }
      throw new Error(data?.message || `Request failed (${response.status})`);
    }
    return data;
  },
};
