import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  splitting: false,
  sourcemap: true,
  clean: true,
  treeshake: true,
  minify: false,
  noExternal: ['pretty-format'],
  esbuildOptions(options) {
    // Force CJS resolution for bundled packages to avoid broken ESM interop chains.
    // pretty-format's index.mjs re-exports via `export default cjsModule.default`,
    // but esbuild's interop makes cjsModule the format function itself, so .default is undefined.
    options.conditions = ['require', 'default'];
  },
});
