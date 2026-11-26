export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api/v1";

type ApiEnvelope<T> = {
  success: boolean;
  message: string;
  data?: T;
  errors?: string[];
};

export class ApiError extends Error {
  status: number;
  errors?: string[];

  constructor(message: string, status: number, errors?: string[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

async function send(path: string, options: RequestInit = {}): Promise<Response> {
  // FormData needs the browser to set its own multipart Content-Type (with
  // the boundary), so the JSON default is only applied to other bodies.
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  try {
    return await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError("Unable to reach the server. Please try again.", 0);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await send(path, options);
  const body = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;

  if (!res.ok || !body || body.success === false) {
    const message = body?.message ?? "Something went wrong.";
    throw new ApiError(message, res.status, body?.errors);
  }

  return body.data as T;
}

function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const match = header.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Downloads a file from an authenticated endpoint and hands it to the browser
 * as a normal download. Unlike `window.open`, API errors (e.g. "nothing to
 * export") surface as an ApiError the caller can toast, not a JSON tab.
 */
async function download(path: string, fallbackName: string): Promise<void> {
  const res = await send(path, { method: "GET" });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiEnvelope<unknown> | null;
    throw new ApiError(body?.message ?? "Download failed.", res.status, body?.errors);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filenameFromDisposition(res.headers.get("Content-Disposition")) ?? fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path, { method: "GET" }),
  post: <T>(path: string, data?: unknown) =>
    request<T>(path, {
      method: "POST",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    }),
  put: <T>(path: string, data?: unknown) =>
    request<T>(path, {
      method: "PUT",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    }),
  patch: <T>(path: string, data?: unknown) =>
    request<T>(path, {
      method: "PATCH",
      body: data !== undefined ? JSON.stringify(data) : undefined,
    }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
  /** POSTs a single file as multipart field `file`. */
  upload: <T>(path: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return request<T>(path, { method: "POST", body: formData });
  },
  download,
};
