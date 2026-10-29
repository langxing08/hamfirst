import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'

/**
 * @calc → R8.4 共享计算模块（/root/projects/hamfirst/src/calc，纯函数无 Workers 依赖）。
 * 工具页计算逻辑一律 import 自共享模块，页面不自写公式（R8.3 派工纪律）。
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@calc': fileURLToPath(new URL('../src/calc', import.meta.url)),
    },
  },
  server: { port: 5180, strictPort: true },
  preview: { port: 5181, strictPort: true },
  build: { outDir: 'dist' },
})
