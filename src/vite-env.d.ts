declare module '*.css';
declare module '*.mp3' {
  const url: string;
  export default url;
}
declare module '*.png' {
  const url: string;
  export default url;
}

interface ImportMetaEnv {
  /** '1' only in the build the browser check runs (npm run build:check): it keeps the ?debug=1 hook and the scripted player. */
  readonly VITE_DEBUG_HOOK?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
  /** Vite's file glob; tests/frames.test.ts uses it to read the frame tables as text. */
  glob<T>(pattern: string, options: { query: string; import: 'default'; eager: true }): Record<string, T>;
}
