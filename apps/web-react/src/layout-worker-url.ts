// Vite serves the TypeScript module directly in development. The production
// plugin resolves the same entry to a content-hashed ES module URL.
export function layoutWorkerUrl(){
  return new URL('./canvas-layout.worker.ts',import.meta.url);
}
