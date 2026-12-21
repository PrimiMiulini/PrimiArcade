/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the PRIMI ARCADE API, e.g. http://localhost:5000/api/v1. Unset = offline build. */
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
