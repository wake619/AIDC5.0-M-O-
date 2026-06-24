import type { ApiErrorPayload } from "@/lib/api-errors";

export type ApiErrorResponse = Partial<ApiErrorPayload> & {
  missing?: string[];
  allowedNextStatuses?: string[];
};

export interface OpsApiRequestOptions extends RequestInit {
  label?: string;
  authenticated?: boolean;
  contentType?: boolean;
}

export class OpsApiClient {
  constructor(private readonly headersFactory: (contentType?: boolean) => HeadersInit) {}

  async requestJson<T>(url: string, options: OpsApiRequestOptions = {}): Promise<T> {
    const {
      label = "接口请求",
      authenticated = true,
      contentType = true,
      headers,
      ...requestOptions
    } = options;
    let response: Response;
    try {
      response = await fetch(url, {
        ...requestOptions,
        headers: authenticated ? { ...this.headersFactory(contentType), ...headers, "x-request-id": createRequestId() } : headers
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      throw new Error(`${label}失败：网络不可用或服务未响应`);
    }
    const payload = (await response.json().catch(() => ({}))) as T | ApiErrorResponse;
    if (!response.ok) throw new Error(formatApiError(label, response, payload as ApiErrorResponse));
    return payload as T;
  }

  async downloadArtifact(url: string, filename: string, label = "交付物导出") {
    const response = await fetch(url, { headers: { ...this.headersFactory(), "x-request-id": createRequestId() } });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as ApiErrorResponse;
      throw new Error(formatApiError(label, response, payload));
    }
    await downloadBlob(response, filename);
  }

  async uploadTabularFile<T>(url: string, file: File, label: string): Promise<T> {
    const form = new FormData();
    form.append("file", file);
    return this.requestJson<T>(url, {
      method: "POST",
      body: form,
      contentType: false,
      label
    });
  }
}

function createRequestId() {
  return globalThis.crypto?.randomUUID?.() ?? `req-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

type ApiErrorDetails = {
  missing?: string[];
  allowedNextStatuses?: string[];
};

export function formatApiError(label: string, response: Response, body: ApiErrorResponse) {
  const details = body.details && typeof body.details === "object" && !Array.isArray(body.details) ? (body.details as ApiErrorDetails) : {};
  const missing = body.missing ?? details.missing ?? [];
  const allowedNext = body.allowedNextStatuses ?? details.allowedNextStatuses ?? [];
  const base = `${label}失败：${body.error ?? response.statusText}`;
  const code = body.code ? `（${body.code}）` : "";
  const missingText = missing.length ? `；缺少：${missing.join("、")}` : "";
  const allowedText = allowedNext.length ? `；允许下一步：${allowedNext.join(" → ")}` : "";
  return `${base}${code}${missingText}${allowedText}`;
}

export async function downloadBlob(response: Response, fallbackFilename: string) {
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") || "";
  const filename = disposition.match(/filename="([^"]+)"/)?.[1] || fallbackFilename;
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function downloadDeliveryArtifact(url: string, filename: string, headers: HeadersInit) {
  const response = await fetch(url, { headers });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as ApiErrorResponse;
    throw new Error(formatApiError("交付物导出", response, payload));
  }
  await downloadBlob(response, filename);
}
