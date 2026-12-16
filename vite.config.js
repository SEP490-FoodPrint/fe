import react from "@vitejs/plugin-react"
import path, { dirname } from "path"
import { fileURLToPath } from "url"
import { defineConfig, loadEnv } from "vite"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

function resolveBackendOrigin(apiRoot) {
  try {
    return new URL(apiRoot || "http://localhost:5000/api").origin
  } catch {
    return "http://localhost:5000"
  }
}

const env = loadEnv(process.env.NODE_ENV || "development", process.cwd(), "")
const publicTraceProxy = {
  "/api/public/delivery-items": {
    target: resolveBackendOrigin(env.VITE_API_ROOT || process.env.VITE_API_ROOT),
    changeOrigin: false,
    secure: false,
  },
}

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: {
      src: path.resolve(__dirname, "./src"),
    },
  },
  plugins: [react()],

  build: {
    outDir: "dist",
    sourcemap: true,
    chunkSizeWarningLimit: 2000,
  },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: `@use "/src/assets/scss/responsive/responsive.scss" as *;\n`,
      },
    },
  },

  server: {
    port: 3001,
    strictPort: true,
    open: true,
    proxy: publicTraceProxy,
  },
  preview: {
    proxy: publicTraceProxy,
  },
})
