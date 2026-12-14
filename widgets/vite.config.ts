import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const proxyTarget = env.VITE_API_PROXY_TARGET || "http://127.0.0.1:8000";
  const proxy = {
    "/api": { target: proxyTarget, changeOrigin: true },
    "/ws": { target: proxyTarget, ws: true, changeOrigin: true },
  };

  return {
    plugins: [react(), tailwindcss()],
    publicDir: fileURLToPath(new URL("../frontend/public", import.meta.url)),
    server: {
      host: "127.0.0.1",
      port: 5174,
      strictPort: true,
      proxy,
    },
    preview: {
      host: "127.0.0.1",
      port: 4174,
      strictPort: true,
      proxy,
    },
    build: {
      outDir: "dist",
      emptyOutDir: true,
    },
  };
});
