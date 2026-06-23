import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// AIDA 数据中心前端构建配置。
// 前后端独立部署：本项目是独立前端服务，构建产物输出到本地 dist/。
// 说明：现有 UI 代码沿用全局 window 桥接（见 src 各文件顶部 preamble），
// 因此这些 .jsx 文件含 window 赋值等副作用，Fast Refresh 对其不生效属正常现象。
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
    // 开发时把 /api 代理到后端，便于联调
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
  },
});
