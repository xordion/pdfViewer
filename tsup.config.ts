import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["index.ts"],
  format: ["cjs", "esm"],
  dts: true,
  sourcemap: false,
  clean: true,
  minify: "terser",
  treeshake: true,
  splitting: false,
  bundle: true,
  outDir: "dist",
  target: "es2020",
  external: ["react", "react-dom", "pdfjs-dist"],
  define: {
    __DEV__: "false",
    "process.env.NODE_ENV": "\"production\""
  }
});

