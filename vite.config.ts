import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// `base: "./"` makes the build work from any sub-path, e.g. GitHub Pages
// (https://<user>.github.io/<repo>/) without further configuration.
export default defineConfig({
  base: "./",
  plugins: [react()],
  worker: { format: "es" },
  optimizeDeps: {
    exclude: ["@myriaddreamin/typst-ts-web-compiler", "@myriaddreamin/typst-ts-renderer"],
  },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 4000,
  },
});
