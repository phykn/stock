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
    // 한국 시간대에서도 그래프 눈금이 맞는지 보려고 시간대를 고정해요.
    env: { TZ: "Asia/Seoul" },
  },
});
