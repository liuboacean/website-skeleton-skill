/**
 * api — 统一 HTTP 客户端
 *
 * 功能：
 * - 自动携带 Authorization header（从 AuthService 获取 token）
 * - 401 → 尝试 refresh token，失败则跳转登录
 * - JSON 自动序列化/反序列化
 * - 统一错误处理
 *
 * 用法：
 *   import { api } from './api.js';
 *   const products = await api.get('/products', { page: 1 });
 *   const created = await api.post('/products', { name: '...' });
 */

import { auth } from '../app.js';
import { navigate } from '../utils/router.js';
import { REFRESH_TOKEN_KEY } from '../utils/constants.js';

const BASE = '/api';

/**
 * 统一请求函数
 */
async function request(method, path, options = {}) {
  const { body, params, headers: extraHeaders, raw } = options;

  // 拼 URL
  let url = `${BASE}${path}`;
  if (params) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const qstr = qs.toString();
    if (qstr) url += `?${qstr}`;
  }

  // 构造请求头
  const headers = {
    'Content-Type': 'application/json',
    ...extraHeaders,
  };

  // 自动携带 token
  const token = auth?.getToken?.();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // 发起请求
  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new NetworkError('网络连接失败，请检查网络', err);
  }

  // 401 — 尝试 refresh
  if (res.status === 401) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      // 重试原请求（用新 token）
      const newToken = auth.getToken();
      headers['Authorization'] = `Bearer ${newToken}`;
      res = await fetch(url, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
    } else {
      // refresh 失败 → 跳转登录
      auth.clearSession();
      navigate('/login');
      throw new AuthError('登录已过期，请重新登录');
    }
  }

  // 解析响应
  if (raw) return res;

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json()
    : await res.text();

  if (!res.ok) {
    const msg = data?.message || data?.error || `请求失败 (${res.status})`;
    throw new ApiError(msg, res.status, data);
  }

  return data;
}

/**
 * 尝试刷新 token
 */
async function tryRefresh() {
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return false;

  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;

    const data = await res.json();
    auth.setSession(data.token, data.refreshToken, data.user);
    return true;
  } catch {
    return false;
  }
}

// ===================== 导出 API 对象 =====================

export const api = {
  get(path, params) {
    return request('GET', path, { params });
  },

  post(path, body) {
    return request('POST', path, { body });
  },

  put(path, body) {
    return request('PUT', path, { body });
  },

  del(path, params) {
    return request('DELETE', path, { params });
  },

  /**
   * 上传文件（multipart/form-data）
   */
  upload(path, formData) {
    const token = auth?.getToken?.();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    // 不设置 Content-Type → fetch 自动设置 multipart boundary
    return request('POST', path, { body: formData, headers, raw: true });
  },
};

// ===================== 错误类 =====================

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export class NetworkError extends Error {
  constructor(message, original) {
    super(message);
    this.name = 'NetworkError';
    this.original = original;
  }
}

export class AuthError extends Error {
  constructor(message) {
    super(message);
    this.name = 'AuthError';
  }
}
