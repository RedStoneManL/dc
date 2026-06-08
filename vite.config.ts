import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
// 构建产物直接输出到后端托管目录，供 start.py 一键启动使用
const backendFrontend = path.resolve(rootDir, '../aida-data-center/frontend');

// AIDA 数据中心前端构建配置。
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
    outDir: backendFrontend,
    emptyOutDir: true,
    chunkSizeWarningLimit: 2000,
  },
});
