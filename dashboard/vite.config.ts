import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 3000,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:3011",
        changeOrigin: true,
        configure(proxy) {
          proxy.on("proxyReq", (request, incoming) => {
            // Rewrite only this development page's own origin.
            if (incoming.headers.origin === "http://127.0.0.1:3000")
              request.setHeader("Origin", "http://127.0.0.1:3011");
          });
        },
      },
    },
  },
});
