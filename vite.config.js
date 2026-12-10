import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/admin/" : "/",
  plugins: [react(), tailwindcss()],
  // Employee portal uses 5173; the admin panel runs on 5174.
  // Add http://localhost:5174 to CORS_ORIGIN in the backend .env.
  server: { port: 5174, strictPort: true },
  preview: { port: 5174 },
}));
