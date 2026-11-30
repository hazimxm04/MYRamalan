import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" makes the built site work under any path, e.g. https://<user>.github.io/MYRamalan/
export default defineConfig({
  base: "./",
  plugins: [react()],
  test: { include: ["src/**/*.test.ts", "scripts/**/*.test.mjs"] },
});
