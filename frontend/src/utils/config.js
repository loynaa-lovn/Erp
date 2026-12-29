/**
 * 接口地址配置
 * H5 本地开发直接访问 127.0.0.1；
 * 真机 / 小程序访问时，请把地址改为电脑局域网 IP（如 http://192.168.1.10:3000/api）
 * 也可以通过前端 .env 文件中的 VITE_API_BASE / VITE_AI_BASE 覆盖
 */
const fallbackApi = 'http://127.0.0.1:3000/api';
const fallbackAi = 'http://127.0.0.1:8000';

export const API_BASE = import.meta.env.VITE_API_BASE || fallbackApi;
export const AI_BASE = import.meta.env.VITE_AI_BASE || fallbackAi;