/**
 * AuthService — 认证服务
 *
 * 管理用户登录/注册/登出/会话检查。
 * 导出单例供全局使用（通过 app.js 的 export const auth）。
 *
 * 事件：
 *   auth:login   — 用户登录成功
 *   auth:logout  — 用户登出
 *   auth:updated — 用户信息更新
 */

import { api } from './api.js';
import { bus } from '../app.js';
import { storage } from '../utils/storage.js';

const TOKEN_KEY = 'token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_KEY = 'user';

export class AuthService {
  constructor() {
    /** @type {Object|null} */
    this.user = null;
    /** @type {string|null} */
    this._token = null;
    /** @type {string|null} */
    this._refreshToken = null;
  }

  // ===================== 登录 =====================

  /**
   * 登录
   * @param {string} email
   * @param {string} password
   * @returns {Promise<Object>} 用户信息
   */
  async login(email, password) {
    const data = await api.post('/auth/login', { email, password });
    this.setSession(data.token, data.refreshToken, data.user);
    bus.emit('auth:login', this.user);
    return this.user;
  }

  // ===================== 注册 =====================

  /**
   * 注册
   * @param {string} email
   * @param {string} password
   * @param {string} name
   */
  async register(email, password, name) {
    const data = await api.post('/auth/register', { email, password, name });
    // 注册成功后自动跳转登录页（由调用方处理 navigate）
    return data;
  }

  // ===================== 登出 =====================

  /**
   * 登出
   */
  async logout() {
    try {
      await api.post('/auth/logout');
    } catch {
      // 即使服务端报错，也清除本地状态
    }
    this.clearSession();
    bus.emit('auth:logout');
  }

  // ===================== 会话检查 =====================

  /**
   * 检查登录状态（应用启动时调用）
   * 如果有本地 token，尝试用 /api/auth/me 验证
   */
  async checkSession() {
    const token = storage.get(TOKEN_KEY);
    const refreshToken = storage.get(REFRESH_TOKEN_KEY);
    const user = storage.get(USER_KEY);

    if (!token) {
      this.user = null;
      this._token = null;
      return;
    }

    this._token = token;
    this._refreshToken = refreshToken;
    this.user = user;

    try {
      // 向后端验证 session 是否有效
      const me = await api.get('/auth/me');
      this.user = me;
      storage.set(USER_KEY, me);
      bus.emit('auth:updated', this.user);
    } catch {
      // 验证失败 → 本地数据仍保留，但标记为未登录
      // 后续 401 会触发 refresh 或跳转
    }
  }

  // ===================== Token / Session 管理 =====================

  /**
   * 获取当前 access token
   * @returns {string|null}
   */
  getToken() {
    return this._token || storage.get(TOKEN_KEY);
  }

  /**
   * 是否已登录
   * @returns {boolean}
   */
  isLoggedIn() {
    return !!this.getToken() && !!this.user;
  }

  /**
   * 存储 session 数据（登录成功 / refresh 成功后调用）
   * @param {string} token
   * @param {string} refreshToken
   * @param {Object} user
   */
  setSession(token, refreshToken, user) {
    this._token = token;
    this._refreshToken = refreshToken;
    this.user = user;

    storage.set(TOKEN_KEY, token);
    storage.set(REFRESH_TOKEN_KEY, refreshToken);
    storage.set(USER_KEY, user);
  }

  /**
   * 清除本地 session（登出时调用）
   */
  clearSession() {
    this._token = null;
    this._refreshToken = null;
    this.user = null;

    storage.remove(TOKEN_KEY);
    storage.remove(REFRESH_TOKEN_KEY);
    storage.remove(USER_KEY);
  }
}
