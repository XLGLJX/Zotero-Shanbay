export interface ShanbayErrorData {
  data?: unknown;
  message?: string;
  status?: number;
}

export interface ShanbayResponse<T> {
  data: T;
  status: number;
}

export interface ShanbayAudio {
  ipa: string;
  name: string;
  sense_id: null | string;
  urls: string[];
}

export interface ShanbayDefinition {
  def: string;
  dict_id: string;
  pos: string;
  sense_id: string;
}

export interface ShanbayWordData {
  audios?: Array<{ uk?: ShanbayAudio; us?: ShanbayAudio }>;
  content: string;
  definitions?: {
    cn?: ShanbayDefinition[];
    en?: ShanbayDefinition[];
    en_v2?: ShanbayDefinition[];
  };
  exists?: boolean | string;
  id: string;
  id_int?: string;
  labels?: number[];
  ref_id?: string;
  vocab_type?: string;
}

export interface WordCheckResponse {
  objects?: Array<{ exists: boolean | string }>;
}

export interface ShanbayCookie {
  host: string;
  name: string;
  originAttributes?: Record<string, unknown>;
  path: string;
  value: string;
}

export class ShanbayAuthError extends Error {
  constructor(message = "Shanbay login required") {
    super(message);
    this.name = "ShanbayAuthError";
  }
}

export class ShanbayNotFoundError extends Error {
  constructor(message = "Word not found") {
    super(message);
    this.name = "ShanbayNotFoundError";
  }
}
