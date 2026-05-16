import {
  ShanbayAuthError,
  ShanbayNotFoundError,
  type ShanbayResponse,
  type ShanbayWordData,
  type WordCheckResponse,
} from "./types";
import { getShanbayCookieHeader } from "./auth";

const API_BASE = "https://apiv3.shanbay.com";

export async function lookupWord(word: string) {
  const data = await request<ShanbayWordData>(
    "GET",
    `${API_BASE}/abc/words/senses?vocabulary_content=${encodeURIComponent(word)}`,
  );
  if (!data.id) {
    throw new ShanbayNotFoundError();
  }

  const exists = await checkWordAdded(data.id);
  return {
    ...data,
    exists,
  };
}

export async function checkWordAdded(vocabId: string) {
  const data = await request<WordCheckResponse>(
    "GET",
    `${API_BASE}/wordscollection/words_check?vocab_ids=${encodeURIComponent(vocabId)}`,
  );
  return data.objects?.[0]?.exists ?? false;
}

export async function addWordToBook(word: string, vocabId: string) {
  return request<unknown>("POST", `${API_BASE}/news/words`, {
    article_id: "",
    business_id: 2,
    paragraph_id: "",
    sentence_id: "",
    source_content: "",
    source_name: "",
    summary: word,
    vocab_id: vocabId,
  });
}

async function request<T>(
  method: "GET" | "POST",
  url: string,
  body?: Record<string, unknown>,
): Promise<T> {
  const cookie = getShanbayCookieHeader();
  if (!cookie) {
    throw new ShanbayAuthError();
  }

  const headers: Record<string, string> = {
    Accept: "application/json",
    Cookie: cookie,
  };
  if (body) {
    headers["Content-Type"] = "application/json";
  }

  const response = await zoteroRequest<T>(method, url, headers, body);
  if (response.status === 401 || response.status === 403) {
    throw new ShanbayAuthError();
  }
  if (response.status === 404) {
    throw new ShanbayNotFoundError();
  }
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Shanbay API failed: HTTP ${response.status}`);
  }
  return response.data;
}

async function zoteroRequest<T>(
  method: "GET" | "POST",
  url: string,
  headers: Record<string, string>,
  body?: Record<string, unknown>,
): Promise<ShanbayResponse<T>> {
  const http = (Zotero as any).HTTP;
  if (http?.request) {
    const response = await http.request(method, url, {
      body: body ? JSON.stringify(body) : undefined,
      headers,
      responseType: "json",
    });
    return {
      data: parseResponse<T>(response.response ?? response.responseText),
      status: response.status,
    };
  }

  const response = await fetch(url, {
    body: body ? JSON.stringify(body) : undefined,
    headers,
    method,
  });
  return {
    data: parseResponse<T>(await response.text()),
    status: response.status,
  };
}

function parseResponse<T>(data: unknown): T {
  if (typeof data === "string") {
    return JSON.parse(data) as T;
  }
  return data as T;
}
