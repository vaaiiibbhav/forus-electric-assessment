/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the API. Falls back to the Vite dev proxy at /api. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
