/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BACKEND: 'real' | 'fake';
  readonly VITE_IMAGES: 'cdn' | 'local';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
