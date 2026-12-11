import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./": 만든 파일을 어느 주소 아래에 올려도 돌아가게 해요.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1500 },
  test: {
    environment: "jsdom",
    include: ["tests/ui/**/*.test.jsx"],
    setupFiles: ["tests/ui/setup.js"],
  },
});
