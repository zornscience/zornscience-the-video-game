declare module '*.css';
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
}
