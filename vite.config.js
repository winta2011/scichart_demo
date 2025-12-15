import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import topLevelAwait from 'vite-plugin-top-level-await'
// 注释/删除 wasm 插件（不再依赖它）
// import wasm from 'vite-plugin-wasm'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname);

export default defineConfig({
  root: projectRoot,
  // 移除 wasm() 插件
  plugins: [topLevelAwait(), vue()], 
  optimizeDeps: {
    // 排除 SciChart，避免 Vite 预构建时处理 Wasm
    // exclude: ['scichart'],
    esbuildOptions: {
      keepNames: true, // 保留变量名，避免混淆
    }
  },
  server: {
    host: '0.0.0.0',
    port: 8077,
    fs: { allow: [projectRoot] },
    // 无需配置 Wasm MIME 类型（手动加载）
  },
  resolve: {
    extensions: ['.mjs', '.js', '.vue', '.json'],
    alias: { '@': path.resolve(projectRoot, 'src') }
  },
  // 移除 Wasm 相关的 assetsInclude（手动处理）
  // assetsInclude: ['**/*.wasm'],
  build: {
    assetsInlineLimit: 0,
    // 生产环境可开启，但保留关键配置
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        unused: false, // 禁用：避免删除 Wasm 相关代码
        dead_code: false, // 禁用：避免删除 Wasm 相关代码
      },
      mangle: false, // 核心：禁用标识符混淆
      keep_classnames: true,
      keep_fnames: true,
    },
    rollupOptions: {
      output: {
        assetFileNames: 'assets/[name].[hash].[ext]',
        entryFileNames: 'assets/[name].[hash].js',
        chunkFileNames: 'assets/[name].[hash].js',
      },
      plugins: [
        {
          name: 'clean-invalid-imports',
          // 拦截并忽略对 "a" 和 Wasm 的无效解析
          resolveId(id) {
            if (id === 'a') return { id, external: true };
            // 忽略 Wasm 文件的解析（交给手动加载）
            if (id.includes('.wasm')) return { id, external: true };
          },
          transform(code) {
            // 移除所有对 "a" 的无效导入
            return code
              .replace(/import\s+["']a["'];/g, '')
              .replace(/require\(["']a["']\)/g, 'null');
          }
        }
      ]
    },
    brotliSize: false,
  }
})