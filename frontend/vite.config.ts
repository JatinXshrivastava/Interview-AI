import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),tailwindcss()],
  server: {
    host: "localhost",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api/interview": {
        target: "http://127.0.0.1:3000",
        changeOrigin: true,
        timeout: 125000,
        proxyTimeout: 125000,
      },
      "/api/auth": {
        target: "http://127.0.0.1:3000",
        changeOrigin: true,
        timeout: 15000,
        proxyTimeout: 15000,
        configure(proxy) {
          proxy.on("error", (error, _request, response) => {
            const code = "code" in error ? String(error.code) : "NETWORK_ERROR";
            console.error("Authentication proxy could not connect to http://127.0.0.1:3000:", code);
            if ("writeHead" in response && !response.headersSent) {
              response.writeHead(502, { "Content-Type": "application/json" });
              response.end(JSON.stringify({
                message: "The frontend could not connect to the authentication API at 127.0.0.1:3000 (" + code + "). Check the backend's HTTP listener; MongoDB connectivity is separate.",
              }));
            }
          });
        },
      },
    },
  },
})
