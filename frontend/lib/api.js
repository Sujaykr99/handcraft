const API_URL = "";

export async function apiRequest(endpoint, method = "GET", body = null, token = null) {
  const multipart = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = body != null && !multipart ? { "Content-Type": "application/json" } : {};
  const sessionToken = token;
  if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
  const config = { method, headers };
  if (body != null) config.body = multipart ? body : JSON.stringify(body);
  let response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, { ...config, cache: "no-store", signal: AbortSignal.timeout(45000) });
  } catch {
    throw new Error("The shop could not be reached. Please try again.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
}

export { API_URL };