import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { createApiPlugin } from "./scripts/vite-api-plugin";

export default defineConfig({
  base: process.env.BASE_PATH ?? "/",
  plugins: [react(), createApiPlugin()],
  server: {
    port: 5173,
    strictPort: true,
  },
});