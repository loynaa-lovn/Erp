import { defineConfig } from 'vite';
import uni from '@dcloudio/vite-plugin-uni';

// uni-app 官方 Vite 插件，H5 与小程序共用一套源码
export default defineConfig({
  plugins: [uni()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    // 启动后自动打开默认浏览器，终端里无需手动复制地址
    open: true
  }
});