/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
const { useState, useEffect, useMemo, useRef } = React;
const { Avatar, AvatarStack, avColor, avColorsForList, Status, IconTile, KPI, Bar, PageHeader, SearchInline, Seg, Pills, Btn, DataTable, Drawer, Card, useFilter, STATUS_MAP, RoleTag, PersonRole, formatFileSize, downloadTextFile, countDirTreeStats, buildDirTreeMarkdown, displayProjectLocation, ProjectLocationText, fileTypeIcon, DirBreadcrumb, DirTreeNode, AssetDirExplorer, FSCommandLog, makeDirMutator, toast, Modal, FormModal, FormField, SearchSelect, SearchMultiSelect, CheckboxGroup, TagsInput, ConfirmModal, maskSecret, Icon, FileTypeIcon, OrgFormatIcon, resolveOrgAssetFormat, resolveFileFormat, FILE_TYPE_STYLES } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* pages-assets.jsx — 项目资产（首页）；点击项目抽屉展示目录结构 */

/* ==========================================================================
   DCServer — 真实服务器文件服务客户端（对接 /api/* 接口）
   --------------------------------------------------------------------------
   后端：/home/aida_data_center/项目资产 下每个项目文件夹命名为「项目ID-项目名称」；详见 server/。
   配置（baseUrl / 轮询秒数）持久化在 localStorage，可在页面上修改。
   ========================================================================== */
const DCServer = (function () {
  // 对接 aida-data-center 后端（/api/v1/*，{code,message,data} 封套）。
  // 现有前端按「路径」操作；本层在内存目录树中把 路径 解析为后端的 nodeId / fileId。
  const LS_KEY = 'aida.dc.server';
  const TOKEN_KEY = 'aida.dc.token';
  const STALE_BASE_URLS = new Set([
    'http://10.143.2.231:8765', 'http://10.143.2.231:8000',
    'http://localhost:8765', 'http://127.0.0.1:8765',
  ]);
  const ADMIN = { username: 'admin', password: 'admin@123' };
  const AUTH_EXEMPT = new Set(['/api/v1/health', '/api/v1/users/login']);

  // 后端托管前端时用当前页面同源；本地 file:// 打开时回退 localhost:8000
  function inferredBaseUrl() {
    if (typeof window !== 'undefined' && window.location && /^https?:$/i.test(window.location.protocol)) {
      return window.location.origin;
    }
    return 'http://localhost:8000';
  }

  let cfg = load();
  let status = { state: 'idle', lastOk: null, error: null }; // idle | connecting | ok | error
  const listeners = new Set();
  let healthTimer = null;

  let token = null;
  try { token = localStorage.getItem(TOKEN_KEY) || null; } catch (e) {}
  let currentUserId = null;
  let currentUserInfo = null;
  let authPromise = null;

  // 内存目录树缓存（用于把前端路径解析为后端 nodeId / fileId）
  const treeCache = { proj: {}, org: null };
  // 服务器项目列表缓存（PRJ-xxx ↔ UUID 映射）
  let serverProjectList = [];

  function normalizeBaseUrl(url) {
    let u = (url || '').trim().replace(/\/+$/, '');
    if (u.includes(':8765')) u = u.replace(':8765', ':8000');
    return u;
  }

  function load() {
    const inferred = inferredBaseUrl();
    try {
      const saved = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {};
      let baseUrl = normalizeBaseUrl(saved.baseUrl);
      // 无保存 / 旧版文件服务端口 / 旧默认远程地址 → 跟随当前页面或 localhost
      if (!baseUrl || STALE_BASE_URLS.has(baseUrl)) baseUrl = inferred;
      return { baseUrl, pollSec: Math.max(2, Number(saved.pollSec) || 10) };
    } catch (e) {
      return { baseUrl: inferred, pollSec: 10 };
    }
  }
  function persist() { try { localStorage.setItem(LS_KEY, JSON.stringify(cfg)); } catch (e) {} }
  function persistToken() {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (e) {}
  }
  function notify() { listeners.forEach(l => { try { l(); } catch (e) {} }); }
  function pollMs() { return Math.max(2, Number(cfg.pollSec) || 10) * 1000; }
  function setStatus(state, error) {
    const next = {
      state,
      lastOk: state === 'ok' ? Date.now() : status.lastOk,
      error: error || null,
    };
    if (status.state === next.state && status.error === next.error) return;
    status = next;
    notify();
  }

  // ---- 底层请求：拼 baseUrl、带 Bearer、解 {code,message,data} 封套 ----
  async function apiFetch(path, { method = 'GET', jsonBody, form, auth = true } = {}) {
    if (auth && !token && !AUTH_EXEMPT.has(path)) {
      try { await ensureAuth(); } catch (e) { /* 登录失败时仍继续，让后端决定 401 */ }
    }
    const headers = {};
    if (jsonBody !== undefined) headers['Content-Type'] = 'application/json';
    if (auth && token) headers['Authorization'] = 'Bearer ' + token;
    const url = cfg.baseUrl.replace(/\/+$/, '') + path;
    const r = await fetch(url, {
      method,
      headers,
      body: form ? form : (jsonBody !== undefined ? JSON.stringify(jsonBody) : undefined),
    });
    let data = {};
    try { data = await r.json(); } catch (e) {}
    if (r.status === 401 || data.code === 401) {
      token = null; persistToken();
      throw new Error(data.message || '未授权（请检查管理员账号）');
    }
    if (!r.ok || (data && data.code !== undefined && data.code !== 0)) {
      throw new Error((data && data.message) || ('HTTP ' + r.status));
    }
    return data ? data.data : null;
  }

  // ---- 自动登录：预置管理员，前端无感 ----
  async function doLogin() {
    const d = await apiFetch('/api/v1/users/login', { method: 'POST', jsonBody: ADMIN, auth: false });
    token = d && d.token;
    persistToken();
    try {
      const me = await apiFetch('/api/v1/users/me', { auth: true });
      currentUserId = me && me.userId;
      currentUserInfo = me || null;
    } catch (e) { /* /me 失败不影响后续机机放行 */ }
    return token;
  }
  function ensureAuth() {
    if (token) return Promise.resolve(token);
    if (!authPromise) authPromise = doLogin().finally(() => { authPromise = null; });
    return authPromise;
  }

  async function health() {
    if (status.state !== 'ok') setStatus('connecting');
    const tryHealth = () => apiFetch('/api/v1/health', { auth: false });
    try {
      await tryHealth();
      setStatus('ok');
      ensureAuth().catch(() => {}); // 后台预登录，token 就绪供后续接口使用
      return { ok: true };
    } catch (e) {
      // 保存的地址不可达时，自动回退到当前页面同源 / localhost:8000
      const fallback = inferredBaseUrl();
      if (normalizeBaseUrl(cfg.baseUrl) !== fallback) {
        cfg.baseUrl = fallback;
        persist();
        token = null; persistToken();
        try {
          await tryHealth();
          setStatus('ok');
          ensureAuth().catch(() => {});
          return { ok: true, fallback: true };
        } catch (e2) { /* 继续走下方错误展示 */ }
      }
      setStatus('error', e.message);
      throw e;
    }
  }
  function scheduleHealthPoll() {
    clearInterval(healthTimer);
    healthTimer = setInterval(() => { health().catch(() => {}); }, pollMs());
  }

  // ---- 目录树映射与路径解析（后端 nodeId/fileId ↔ 前端路径）----
  function mapNode(n) {
    const node = {
      name: n.name,
      type: n.type === 'file' ? 'file' : 'dir',
      nodeId: n.nodeId,
      fileId: n.fileId || null,
      moduleCode: n.moduleCode || null,
      fileStage: n.fileStage || null,
      logicalPath: n.logicalPath || '',
    };
    if (node.type === 'file') {
      if (n.sizeBytes != null) node.size = Number(n.sizeBytes) || 0;
      if (n.modified) node.modified = String(n.modified).slice(0, 16).replace('T', ' ');
    }
    if (node.type === 'dir') node.children = (n.children || []).map(mapNode);
    return node;
  }
  function wrapProjectRoot(projectId, list) {
    return { name: projectId, type: 'dir', nodeId: null, children: (list || []).map(mapNode) };
  }
  function wrapOrgRoot(list) {
    const arr = (list || []).map(mapNode);
    if (arr.length === 1 && arr[0].type === 'dir') return arr[0]; // 「组织资产」根节点
    return { name: '组织资产', type: 'dir', nodeId: null, children: arr };
  }
  function resolveByPath(root, path) {
    if (!root) return null;
    if (!path) return root;
    let cur = root;
    for (const seg of String(path).split('/').filter(Boolean)) {
      const next = (cur.children || []).find(c => c.name === seg);
      if (!next) return null;
      cur = next;
    }
    return cur;
  }

  // 路径 → 节点链（含 root），用于把"路径"拆解为后端语义参数（moduleCode/fileStage/folderSubPath）
  function chainByPath(root, path) {
    if (!root) return null;
    const chain = [root];
    for (const seg of String(path || '').split('/').filter(Boolean)) {
      const next = (chain[chain.length - 1].children || []).find(c => c.name === seg);
      if (!next) return null;
      chain.push(next);
    }
    return chain;
  }

  // 由节点链（末节点为目标目录）算出语义定位：阶段根（或模块根）之后的相对路径即 folderSubPath
  function folderLocator(chain) {
    const target = chain[chain.length - 1];
    const moduleCode = target.moduleCode || 'org-assets';
    const fileStage = target.fileStage || null;
    const baseIdx = fileStage
      ? chain.findIndex(n => n.fileStage)
      : chain.findIndex(n => n.moduleCode);
    const subSegs = baseIdx >= 0 ? chain.slice(baseIdx + 1).map(n => n.name) : [];
    return { moduleCode, fileStage, folderSubPath: subSegs.join('/') };
  }

  // 拼接语义下载地址（GET /files/download，查询参数自动编码）
  function buildDownloadUrl({ projectId, moduleCode, fileStage, folderSubPath, fileName }) {
    const qs = new URLSearchParams();
    if (projectId) qs.set('projectId', projectId);
    qs.set('moduleCode', moduleCode);
    if (fileStage) qs.set('fileStage', fileStage);
    if (folderSubPath) qs.set('folderSubPath', folderSubPath);
    qs.set('fileName', fileName);
    return cfg.baseUrl.replace(/\/+$/, '') + '/api/v1/files/download?' + qs.toString();
  }

  function treeHasNodeIds(root) {
    if (!root) return false;
    const walk = n => {
      if (n.nodeId != null) return true;
      return (n.children || []).some(walk);
    };
    return walk(root);
  }

  async function fetchProjectTree(projectId) {
    const apiId = resolveServerProjectId(projectId);
    const d = await apiFetch('/api/v1/projects/' + encodeURIComponent(apiId) + '/tree');
    const root = wrapProjectRoot(projectId, d && d.tree);
    treeCache.proj[projectId] = root;
    return root;
  }

  async function fetchOrgTree() {
    const d = await apiFetch('/api/v1/org-assets/tree');
    const root = wrapOrgRoot(d && d.tree);
    treeCache.org = root;
    return root;
  }

  async function ensureOrgTree() {
    if (treeCache.org && treeHasNodeIds(treeCache.org)) return treeCache.org;
    return fetchOrgTree();
  }

  /** 上传/建目录前确保已从服务器拉取带 nodeId 的目录树 */
  async function ensureProjectTree(projectId) {
    const cached = treeCache.proj[projectId];
    if (cached && treeHasNodeIds(cached)) return cached;
    try {
      return await fetchProjectTree(projectId);
    } catch (e) {
      if (!serverProjectList.length) {
        const d = await apiFetch('/api/v1/projects/my?page=1&pageSize=200');
        const list = (d && d.list) || [];
        serverProjectList = list.map(it => ({
          id: it.projectId,
          name: it.projectName,
          projectCode: it.projectCode || '',
          status: it.status,
          created: it.createdAt,
          _pk: it.id,
        }));
      }
      return await fetchProjectTree(projectId);
    }
  }

  async function ensureServerProjectList() {
    if (!serverProjectList.length) {
      try {
        const d = await apiFetch('/api/v1/projects/my?page=1&pageSize=200');
        const list = (d && d.list) || [];
        serverProjectList = list.map(it => ({
          id: it.projectId,
          name: it.projectName,
          projectCode: it.projectCode || '',
          projectLocation: it.projectLocation || '',
          status: it.status,
          created: it.createdAt,
          _pk: it.id,
        }));
      } catch (e) { /* 服务器不可达时沿用本地 ID */ }
    }
    return serverProjectList;
  }

  /** 本地 PRJ-xxx ID → 服务器 UUID（serverProjectId / projectCode / 名称） */
  function resolveServerProjectId(projectId, meta = {}) {
    if (meta.serverProjectId && /^[a-f0-9]{32}$/i.test(meta.serverProjectId)) {
      return meta.serverProjectId;
    }
    if (meta.name) {
      const byName = serverProjectList.find(s => s.name === meta.name);
      if (byName && byName.id) return byName.id;
    }
    if (/^[a-f0-9]{32}$/i.test(projectId)) return projectId;
    const byCode = serverProjectList.find(s => s.projectCode === projectId);
    if (byCode && byCode.id) return byCode.id;
    return projectId;
  }

  function removeProjectFromStore(projectId) {
    if (window.DC.projectDirs) delete window.DC.projectDirs[projectId];
  }

  // Skill 状态枚举映射：后端 draft/published/deprecated → 前端展示态
  function mapSkillStatus(s) {
    const m = { draft: '草稿', published: '已发布', deprecated: '已归档' };
    return m[s] || s || '草稿';
  }

  // 把一个会抛错的服务器写操作 promise 适配为 {ok}/{ok:false,error}
  const toResult = (p, extra) => p.then(
    d => Object.assign({ ok: true }, extra, d && typeof d === 'object' ? d : {}),
    e => ({ ok: false, error: e.message })
  );

  const api = {
    cfg: () => Object.assign({}, cfg),
    enabled: () => true,
    baseUrl: () => cfg.baseUrl,
    pollMs,
    status: () => Object.assign({}, status),
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    setCfg(next) {
      cfg = Object.assign({}, cfg, next);
      persist();
      token = null; persistToken();           // 切换地址后重新登录
      scheduleHealthPoll();
      health().catch(() => {});
      notify();
    },
    health,

    // ===== 读：项目 / 存储 / 目录树 =====
    async listProjects() {
      const d = await apiFetch('/api/v1/projects/my?page=1&pageSize=200');
      const list = (d && d.list) || [];
      serverProjectList = list.map(it => ({
        id: it.projectId,
        _pk: it.id,
        name: it.projectName,
        projectCode: it.projectCode || '',
        bidCode: it.bidCode || '',
        customerName: it.customerName || '',
        status: it.status,
        contractType: it.contractType || '',
        stage: it.stage || '',
        progress: it.progress || 0,
        risk: it.risk || 'low',
        description: it.description || '',
        deliveryTraits: it.deliveryTraits || [],
        tdName: it.tdName || '',
        pdName: it.pdName || '',
        pcmName: it.pcmName || '',
        rootPath: it.rootPath || '',
        creatorId: it.creatorId || null,
        createdAt: it.createdAt,
        updatedAt: it.updatedAt,
      }));
      return serverProjectList;
    },
    // 管理员"项目管理"用：列全部项目（GET /projects，仅管理员可调）。
    // 不写 serverProjectList（那是文件操作用的"我的项目"映射，保持只含本人项目）。
    async listAllProjects() {
      const d = await apiFetch('/api/v1/projects?page=1&pageSize=200');
      const list = (d && d.list) || [];
      return list.map(it => ({
        id: it.projectId,
        _pk: it.id,
        name: it.projectName,
        projectCode: it.projectCode || '',
        bidCode: it.bidCode || '',
        customerName: it.customerName || '',
        status: it.status,
        contractType: it.contractType || '',
        stage: it.stage || '',
        progress: it.progress || 0,
        risk: it.risk || 'low',
        description: it.description || '',
        deliveryTraits: it.deliveryTraits || [],
        tdName: it.tdName || '',
        pdName: it.pdName || '',
        pcmName: it.pcmName || '',
        rootPath: it.rootPath || '',
        creatorId: it.creatorId || null,
        createdAt: it.createdAt,
        updatedAt: it.updatedAt,
      }));
    },
    async getStorageStats() {
      const d = await apiFetch('/api/v1/storage');
      return {
        bytes: (d && d.bytes) || 0,
        files: (d && d.files) || 0,
        dirs: (d && d.dirs) || 0,
        projects: (d && d.projects) || [],
        org: (d && d.org) || { bytes: 0, files: 0 },
      };
    },
    async getTree(projectId) {
      const apiId = resolveServerProjectId(projectId);
      const d = await apiFetch('/api/v1/projects/' + encodeURIComponent(apiId) + '/tree');
      const root = wrapProjectRoot(projectId, d && d.tree);
      treeCache.proj[projectId] = root;
      return { tree: root, rootPath: '' };
    },
    async getOrgTree() {
      const d = await apiFetch('/api/v1/org-assets/tree');
      const root = wrapOrgRoot(d && d.tree);
      treeCache.org = root;
      return { tree: root, rootPath: (d && d.rootPath) || '' };
    },

    // ===== 写：项目目录（路径 → 语义参数）=====
    async mkdir(projectId, dirPath, name) {
      await ensureProjectTree(projectId);
      const chain = chainByPath(treeCache.proj[projectId], dirPath);
      if (!chain) return { ok: false, error: '无法定位父目录（请先刷新目录）' };
      const loc = folderLocator(chain);
      return toResult(apiFetch('/api/v1/directories/create', {
        method: 'POST',
        jsonBody: {
          projectId: resolveServerProjectId(projectId),
          moduleCode: loc.moduleCode,
          fileStage: loc.fileStage,
          folderSubPath: loc.folderSubPath,
          directoryName: name,
        },
      }));
    },
    async rename(projectId, path, newName) {
      await fetchProjectTree(projectId);
      const chain = chainByPath(treeCache.proj[projectId], path);
      if (!chain || chain.length < 2) return { ok: false, error: '无法定位目标（请先刷新目录）' };
      const target = chain[chain.length - 1];
      const apiId = resolveServerProjectId(projectId);
      if (target.type === 'file') {
        const loc = folderLocator(chain.slice(0, -1));
        return toResult(apiFetch('/api/v1/files/rename', {
          method: 'POST',
          jsonBody: { projectId: apiId, moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath, fileName: target.name, newName },
        }));
      }
      const loc = folderLocator(chain);
      return toResult(apiFetch('/api/v1/directories/rename', {
        method: 'POST',
        jsonBody: { projectId: apiId, moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath, newName },
      }));
    },
    async remove(projectId, path) {
      await fetchProjectTree(projectId);
      const chain = chainByPath(treeCache.proj[projectId], path);
      if (!chain || chain.length < 2) return { ok: false, error: '无法定位目标（请先刷新目录）' };
      const target = chain[chain.length - 1];
      const apiId = resolveServerProjectId(projectId);
      if (target.type === 'file') {
        const loc = folderLocator(chain.slice(0, -1));
        return toResult(apiFetch('/api/v1/files/delete', {
          method: 'POST',
          jsonBody: { projectId: apiId, moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath, fileName: target.name },
        }));
      }
      const loc = folderLocator(chain);
      return toResult(apiFetch('/api/v1/directories/delete', {
        method: 'POST',
        jsonBody: { projectId: apiId, moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath },
      }));
    },
    async upload(projectId, dirPath, name, contentBase64) {
      await ensureProjectTree(projectId);
      const chain = chainByPath(treeCache.proj[projectId], dirPath);
      if (!chain) return { ok: false, error: '无法定位上传目录（请进入具体文件夹后再上传，勿在项目根目录上传）' };
      const loc = folderLocator(chain);
      const form = new FormData();
      form.append('file', b64ToBlob(contentBase64, name), name);
      form.append('projectId', resolveServerProjectId(projectId));
      form.append('moduleCode', loc.moduleCode);
      if (loc.fileStage) form.append('fileStage', loc.fileStage);
      if (loc.folderSubPath) form.append('folderSubPath', loc.folderSubPath);
      return toResult(apiFetch('/api/v1/files/upload', { method: 'POST', form }));
    },
    fileUrl(projectId, path) {
      const chain = chainByPath(treeCache.proj[projectId], path);
      if (!chain || chain.length < 2) return null;
      const target = chain[chain.length - 1];
      if (target.type !== 'file') return null;
      const loc = folderLocator(chain.slice(0, -1));
      return buildDownloadUrl({ projectId: resolveServerProjectId(projectId), moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath, fileName: target.name });
    },

    async syncDisk(projectId, dirPath) {
      const apiId = resolveServerProjectId(projectId);
      const body = { projectId: apiId, recursive: true };
      if (dirPath) {
        await ensureProjectTree(projectId);
        const chain = chainByPath(treeCache.proj[projectId], dirPath);
        if (chain) {
          const loc = folderLocator(chain);
          body.moduleCode = loc.moduleCode;
          body.fileStage = loc.fileStage;
          body.folderSubPath = loc.folderSubPath;
        }
      }
      return toResult(apiFetch('/api/v1/files/sync', { method: 'POST', jsonBody: body }));
    },

    // ===== 项目增删改 =====
    async createProject(body) {
      return toResult(apiFetch('/api/v1/projects', { method: 'POST', jsonBody: body }));
    },
    updateProject(id, body) {
      return toResult(apiFetch('/api/v1/projects/' + encodeURIComponent(id), { method: 'PUT', jsonBody: body }));
    },
    deleteProject(id) {
      return toResult(apiFetch('/api/v1/projects/' + encodeURIComponent(id), { method: 'DELETE' }));
    },
    archiveProject(id) {
      return toResult(apiFetch('/api/v1/projects/' + encodeURIComponent(id) + '/archive', {
        method: 'POST', jsonBody: { operatorId: currentUserId || 1 },
      }));
    },

    // ===== 项目审批（对接 /api/v1/projects 审批端点）=====
    async listPendingApprovals(page, pageSize) {
      const qs = new URLSearchParams({ page: String(page || 1), pageSize: String(pageSize || 50) });
      const d = await apiFetch('/api/v1/projects/pending-approval?' + qs.toString());
      return { list: (d && d.list) || [], total: (d && d.total) || 0 };
    },
    approveProject(projectId, comment) {
      return toResult(apiFetch('/api/v1/projects/' + encodeURIComponent(projectId) + '/approve', {
        method: 'POST', jsonBody: { approverId: currentUserId || 1, comment: comment || null },
      }));
    },
    rejectProject(projectId, comment) {
      return toResult(apiFetch('/api/v1/projects/' + encodeURIComponent(projectId) + '/reject', {
        method: 'POST', jsonBody: { approverId: currentUserId || 1, comment },
      }));
    },
    resubmitProject(projectId) {
      return toResult(apiFetch('/api/v1/projects/' + encodeURIComponent(projectId) + '/resubmit', {
        method: 'POST',
      }));
    },

    // ===== 当前登录用户信息 =====
    getCurrentUser() { return currentUserInfo; },

    // ===== 审计日志 =====
    async listAuditLogs(params) {
      const qs = new URLSearchParams();
      if (params.page) qs.set('page', String(params.page));
      if (params.pageSize) qs.set('pageSize', String(params.pageSize));
      if (params.action) qs.set('action', params.action);
      if (params.userId) qs.set('userId', String(params.userId));
      if (params.projectId) qs.set('projectId', String(params.projectId));
      if (params.startTime) qs.set('startTime', params.startTime);
      if (params.endTime) qs.set('endTime', params.endTime);
      const d = await apiFetch('/api/v1/audit-logs?' + qs.toString());
      return { list: (d && d.list) || [], total: (d && d.total) || 0 };
    },

    // ===== 组织资产（路径 → 语义参数；moduleCode 固定 org-assets，无 projectId）=====
    async orgMkdir(path, name) {
      await ensureOrgTree();
      const chain = chainByPath(treeCache.org, path);
      if (!chain) return { ok: false, error: '无法定位父目录（请先刷新目录）' };
      const loc = folderLocator(chain);
      return toResult(apiFetch('/api/v1/directories/create', {
        method: 'POST',
        jsonBody: { moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath, directoryName: name },
      }));
    },
    async orgRename(path, newName) {
      await fetchOrgTree();
      const chain = chainByPath(treeCache.org, path);
      if (!chain || chain.length < 2) return { ok: false, error: '无法定位目标（请先刷新目录）' };
      const target = chain[chain.length - 1];
      if (target.type === 'file') {
        const loc = folderLocator(chain.slice(0, -1));
        return toResult(apiFetch('/api/v1/files/rename', {
          method: 'POST',
          jsonBody: { moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath, fileName: target.name, newName },
        }));
      }
      const loc = folderLocator(chain);
      return toResult(apiFetch('/api/v1/directories/rename', {
        method: 'POST',
        jsonBody: { moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath, newName },
      }));
    },
    async orgRemove(path) {
      await fetchOrgTree();
      const chain = chainByPath(treeCache.org, path);
      if (!chain || chain.length < 2) return { ok: false, error: '无法定位目标（请先刷新目录）' };
      const target = chain[chain.length - 1];
      if (target.type === 'file') {
        const loc = folderLocator(chain.slice(0, -1));
        return toResult(apiFetch('/api/v1/files/delete', {
          method: 'POST',
          jsonBody: { moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath, fileName: target.name },
        }));
      }
      const loc = folderLocator(chain);
      return toResult(apiFetch('/api/v1/directories/delete', {
        method: 'POST',
        jsonBody: { moduleCode: loc.moduleCode, fileStage: loc.fileStage, folderSubPath: loc.folderSubPath },
      }));
    },
    async orgUpload(path, name, contentBase64) {
      await ensureOrgTree();
      const chain = chainByPath(treeCache.org, path);
      if (!chain) return { ok: false, error: '无法定位上传目录（请先刷新目录）' };
      const loc = folderLocator(chain);
      const form = new FormData();
      form.append('file', b64ToBlob(contentBase64, name), name);
      form.append('moduleCode', loc.moduleCode);
      if (loc.folderSubPath) form.append('folderSubPath', loc.folderSubPath);
      return toResult(apiFetch('/api/v1/files/upload', { method: 'POST', form }));
    },
    // 组织资产 moduleCode 固定，路径即 folderSubPath+fileName，无需目录树即可拼地址
    orgFileUrl(path) {
      const parts = String(path || '').split('/').filter(Boolean);
      if (!parts.length) return null;
      const fileName = parts[parts.length - 1];
      const folderSubPath = parts.slice(0, -1).join('/');
      return buildDownloadUrl({ moduleCode: 'org-assets', folderSubPath, fileName });
    },

    // ===== 用户查询（对接 /api/v1/users，PD/TD/管理员可访问）=====
    async listUsers(params) {
      const qs = new URLSearchParams();
      if (params?.keyword) qs.set('keyword', params.keyword);
      qs.set('page', String(params?.page || 1));
      qs.set('pageSize', String(params?.pageSize || 100));
      const suffix = qs.toString() ? '?' + qs.toString() : '';
      const d = await apiFetch('/api/v1/users' + suffix);
      return { list: (d && d.list) || [], total: (d && d.total) || 0 };
    },
    async getAccessibleSkills(username) {
      const d = await apiFetch('/api/v1/users/' + encodeURIComponent(username) + '/accessible-skills');
      return d || { accessibleModules: [], skills: [], total: 0 };
    },

    // ===== 配置中心：人员管理（对接 /api/v1/user-mgmt）=====
    async listUserMgmt(params) {
      const qs = new URLSearchParams();
      if (params?.keyword) qs.set('keyword', params.keyword);
      if (params?.status != null) qs.set('status', String(params.status));
      qs.set('page', String(params?.page || 1));
      qs.set('pageSize', String(params?.pageSize || 100));
      const suffix = qs.toString() ? '?' + qs.toString() : '';
      const d = await apiFetch('/api/v1/user-mgmt' + suffix);
      return (d && d.list) || [];
    },
    async createUserMgmt(body) {
      return toResult(apiFetch('/api/v1/user-mgmt', { method: 'POST', jsonBody: body }));
    },
    async updateUserMgmt(userId, body) {
      return toResult(apiFetch('/api/v1/user-mgmt/' + userId, { method: 'PUT', jsonBody: body }));
    },
    async deleteUserMgmt(userId) {
      return toResult(apiFetch('/api/v1/user-mgmt/' + userId, { method: 'DELETE' }));
    },
    async listMembers(projectUuid) {
      const d = await apiFetch('/api/v1/projects/' + encodeURIComponent(projectUuid) + '/members');
      return (d && d.list) || [];
    },
    addMember(projectUuid, userId, roleId) {
      return toResult(apiFetch('/api/v1/projects/' + encodeURIComponent(projectUuid) + '/members', {
        method: 'POST', jsonBody: { userId, roleId },
      }));
    },
    removeMember(projectUuid, uprId) {
      return toResult(apiFetch('/api/v1/projects/' + encodeURIComponent(projectUuid) + '/members/' + uprId, {
        method: 'DELETE',
      }));
    },

    // ===== 步骤2：列表读取 =====
    // 项目列表 → 前端项目卡片形状（后端缺失的展示字段给空默认值，不渲染假数据）
    async storeListProjects() {
      const list = await this.listProjects();   // 同时刷新 serverProjectList（PRJ↔UUID 映射）
      return (list || []).map(sp => ({
        id: sp.id,
        serverProjectId: sp.id,
        name: sp.name,
        deliveryCode: sp.projectCode || '',
        region: sp.projectLocation || '',
        location: sp.projectLocation || '',
        owner: '',
        members: [],
        status: sp.status || '',
        stage: '',
        pods: 0,
        dataBytes: 0,
        dataGB: 0,
        skills: 0,
        models: 0,
        progress: 0,
        risk: 'low',
        created: sp.created || '',
        updated: sp.created || '',
        containers: 0,
        rootPath: '',
        desc: '',
      }));
    },
    // 组织资产列表 GET /api/v1/org-assets
    async listOrgAssets() {
      const d = await apiFetch('/api/v1/org-assets');
      return ((d && d.list) || []).map(a => {
        const ext = (a.ext || '').replace(/^\./, '').toLowerCase();
        let cat = '文档', format = ext ? ext.toUpperCase() : '—', assetType = 'file';
        if (['xlsx', 'xls', 'csv'].includes(ext)) { cat = '标准表'; format = ext === 'csv' ? 'CSV' : 'XLSX'; assetType = 'table'; }
        else if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) { format = '图片'; }
        else if (ext === 'md') { format = 'Markdown'; }
        return {
          id: a.fileId,
          fileId: a.fileId,
          name: a.fileLogicalName || '',
          cat,
          format,
          assetType,
          pathKey: ext ? `${a.fileLogicalName || ''}.${ext}` : (a.fileLogicalName || ''),
          sizeBytes: a.sizeBytes || 0,
          sizeMB: a.sizeBytes ? +(Number(a.sizeBytes) / 1048576).toFixed(2) : 0,
          maintainer: a.maintainerName || '',
          uploader: a.uploaderName || '',
          description: a.description || '',
          mimeType: a.mimeType || '',
          created: a.createdAt || '',
          updated: a.updatedAt || '',
        };
      });
    },
    async updateOrgAsset(assetName, body) {
      return toResult(apiFetch('/api/v1/org-assets/update', {
        method: 'POST',
        jsonBody: {
          assetName,
          maintainerUsername: (body && body.maintainerUsername) || null,
          description: (body && body.description) || null,
        },
      }));
    },
    // Skill 列表 GET /api/v1/skills?scope=...
    async listSkills(scope, projectId) {
      const qs = new URLSearchParams({ page: '1', pageSize: '200' });
      if (scope) qs.set('scope', scope);
      if (projectId) qs.set('projectId', String(projectId));
      const d = await apiFetch('/api/v1/skills?' + qs.toString());
      return ((d && d.list) || []).map(s => ({
        id: s.skillId,
        skillPk: s.skillPk,
        name: s.skillName,
        module: s.bindsModuleCode || '',
        ver: s.currentVersion || '',
        maintainer: s.ownerName || '',
        status: s.status || 'draft',
        description: s.description || '',
        scope: s.skillScope || scope || '',
        project: s.projectId || '',
        updated: (s.updatedAt || '').slice(0, 10),
      }));
    },
    async skillDetail(skillPk) {
      return apiFetch('/api/v1/skills/' + skillPk);
    },
    async createSkill(body) {
      return toResult(apiFetch('/api/v1/skills', { method: 'POST', jsonBody: body }));
    },
    async deleteSkill(skillPk) {
      return toResult(apiFetch('/api/v1/skills/' + skillPk, { method: 'DELETE' }));
    },
    async deprecateSkill(skillPk) {
      return toResult(apiFetch('/api/v1/skills/' + skillPk + '/deprecate', { method: 'POST' }));
    },
    async publishSkill(skillPk, body) {
      return toResult(apiFetch('/api/v1/skills/' + skillPk + '/publish', { method: 'POST', jsonBody: body }));
    },
    async fuseSkill(body) {
      return toResult(apiFetch('/api/v1/skills/fusion', { method: 'POST', jsonBody: body }));
    },
    // Skill 包：文件夹上传 POST /api/v1/skills/{pk}/upload-folder（files[] + paths[] 一一对应）
    async uploadSkillFolder(skillPk, fileList) {
      const arr = Array.from(fileList || []);
      if (arr.length === 0) return { ok: false, error: '未选择任何文件' };
      const form = new FormData();
      for (const f of arr) {
        const raw = f.webkitRelativePath || f.name;
        // 选择整个文件夹时 webkitRelativePath 形如「pkg/SKILL.md」，剥离顶层目录使内容直落包根
        const rel = raw.includes('/') ? raw.slice(raw.indexOf('/') + 1) : raw;
        form.append('files', f);
        form.append('paths', rel);
      }
      return toResult(apiFetch('/api/v1/skills/' + skillPk + '/upload-folder', { method: 'POST', form }));
    },
    // Skill 包：zip 下载 GET /api/v1/skills/{pk}/download（强制鉴权，需带 Bearer，故走 blob 下载）
    async downloadSkillPackage(skillPk, skillId) {
      if (!token) { try { await ensureAuth(); } catch (e) { /* 让后端决定 401 */ } }
      const url = cfg.baseUrl.replace(/\/+$/, '') + '/api/v1/skills/' + skillPk + '/download';
      const r = await fetch(url, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const blob = await r.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = (skillId || 'skill') + '.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    },
    // ===== 配置中心：模型配置（对接 /api/v1/model-configs）=====
    async listModelConfigs() {
      const d = await apiFetch('/api/v1/model-configs');
      return ((d && d.list) || []).map(m => ({
        id: m.id,
        modelCode: m.modelCode,
        modelName: m.modelName,
        provider: m.provider || '',
        modelId: m.modelId || '',
        baseUrl: m.baseUrl || '',
        apiKey: m.apiKey || '',
        params: m.params || {},
        enabled: m.enabled,
      }));
    },
    async createModelConfig(body) {
      return toResult(apiFetch('/api/v1/model-configs', { method: 'POST', jsonBody: body }));
    },
    async updateModelConfig(id, body) {
      return toResult(apiFetch('/api/v1/model-configs/' + id, { method: 'PUT', jsonBody: body }));
    },
    async deleteModelConfig(id) {
      return toResult(apiFetch('/api/v1/model-configs/' + id, { method: 'DELETE' }));
    },
    // ===== 配置中心：角色 / 权限（对接 /api/v1/roles、/api/v1/permissions）=====
    async listRoles() {
      const d = await apiFetch('/api/v1/roles');
      return ((d && d.list) || []).map(r => ({
        id: r.id,
        roleCode: r.roleCode,
        roleName: r.roleName,
        description: r.description || '',
        userCount: r.userCount || 0,
        permissions: r.permissions || [],
        modules: r.modules || [],
      }));
    },
    async createRole(body) {
      return toResult(apiFetch('/api/v1/roles', { method: 'POST', jsonBody: body }));
    },
    async updateRole(roleId, body) {
      return toResult(apiFetch('/api/v1/roles/' + roleId, { method: 'PUT', jsonBody: body }));
    },
    async setRolePermissions(roleId, permissionIds) {
      return toResult(apiFetch('/api/v1/roles/' + roleId + '/permissions', {
        method: 'PUT', jsonBody: { permissionIds },
      }));
    },
    async listPermissions(resourceDomain) {
      const qs = resourceDomain ? '?resourceDomain=' + encodeURIComponent(resourceDomain) : '';
      const d = await apiFetch('/api/v1/permissions' + qs);
      return (d && d.list) || [];
    },
  };
  api.health().catch(() => {});
  scheduleHealthPoll();
  return api;
})();
window.DCServer = DCServer;

// base64 → Blob/File（上传走 multipart/form-data，对接 /api/v1/files/upload）
function b64ToBlob(b64, name) {
  let bytes = '';
  try { bytes = atob(b64 || ''); } catch (e) { bytes = ''; }
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  try { return new File([arr], name || 'file'); } catch (e) { return new Blob([arr]); }
}

// 生成服务器项目文件夹名：项目ID-项目名称
function projectFolderName(id, name) {
  const safe = (name || '').replace(/[\\/:*?"<>|'‘’‚‛＇＂「」『』《》`´]/g, '').trim();
  return safe ? `${id}-${safe}` : id;
}

// 将字节数格式化为 KPI 展示用的数值与单位
function formatStorageKpi(bytes) {
  if (bytes < 1024) return { value: String(bytes), unit: 'B' };
  if (bytes < 1024 * 1024) return { value: (bytes / 1024).toFixed(1), unit: 'KB' };
  if (bytes < 1024 * 1024 * 1024) return { value: (bytes / (1024 * 1024)).toFixed(2), unit: 'MB' };
  if (bytes < 1024 * 1024 * 1024 * 1024) return { value: (bytes / (1024 * 1024 * 1024)).toFixed(2), unit: 'GB' };
  return { value: (bytes / (1024 * 1024 * 1024 * 1024)).toFixed(2), unit: 'TB' };
}

/* ==========================================================================
   ProjectFS — 项目目录访问层
   --------------------------------------------------------------------------
   - 读：从服务器拉取目录树写入 window.DC.projectDirs[id].tree（源），
     listDir/getNode/countStats 同步读取该源（缓存其克隆）。
   - 写：先本地乐观更新（即时呈现），同时下发服务器 API；失败则回滚（reload）。
   - 轮询：对“正在浏览”的项目按设定间隔 reload，反映服务器侧的增删（双向同步）。
   节点结构：{ name, type: 'dir'|'file', size?, modified?, children? }
   ========================================================================== */
const ProjectFS = (function () {
  const cache = {};
  const subscribers = new Set();
  const active = new Map();   // projectId -> 引用计数（当前被浏览）
  const loaded = new Set();   // 已从服务器加载过的项目
  let inflight = 0;           // 进行中的写操作数（避免轮询竞态）
  let pollTimer = null;

  function notify(projectId) { subscribers.forEach(fn => { try { fn(projectId); } catch (e) {} }); }

  function mockProvider() {
    return {
      getRootPath(projectId) {
        const meta = window.DC.projectDirs?.[projectId];
        return meta?.rootPath || `/data/projects/${projectId}`;
      },
      getTree(projectId) {
        const meta = window.DC.projectDirs?.[projectId];
        if (meta?.tree) return JSON.parse(JSON.stringify(meta.tree));
        return { name: projectId, type: 'dir', children: [] };
      },
    };
  }

  const splitPath = path => (path || '').split('/').filter(Boolean);
  function resolveNode(tree, path) {
    if (!path) return tree;
    let cur = tree;
    for (const seg of splitPath(path)) {
      const next = (cur.children || []).find(c => c.name === seg);
      if (!next) return null;
      cur = next;
    }
    return cur;
  }

  // 返回“活”的源目录树（变更需持久化到此对象）
  function getSourceTree(projectId) {
    window.DC.projectDirs = window.DC.projectDirs || {};
    let meta = window.DC.projectDirs[projectId];
    if (!meta) {
      meta = window.DC.projectDirs[projectId] = {
        rootPath: `/data/projects/${projectId}`,
        tree: { name: projectId, type: 'dir', children: [] },
      };
    }
    if (!meta.tree) meta.tree = { name: projectId, type: 'dir', children: [] };
    return meta.tree;
  }

  function getTree(projectId) {
    if (cache[projectId]) return cache[projectId];
    const tree = mockProvider().getTree(projectId);
    cache[projectId] = tree;
    return tree;
  }

  function getRootPath(projectId) { return mockProvider().getRootPath(projectId); }

  // 把服务器返回的树写入源 + 清缓存 + 通知
  function applyServerTree(projectId, serverTree, rootPath) {
    window.DC.projectDirs = window.DC.projectDirs || {};
    const meta = window.DC.projectDirs[projectId] || (window.DC.projectDirs[projectId] = {});
    meta.tree = serverTree || { name: projectId, type: 'dir', children: [] };
    if (rootPath) meta.rootPath = rootPath;
    delete cache[projectId];
    loaded.add(projectId);
    notify(projectId);
  }

  function syncUpdatedTime() {}
  function syncDataSize() {}

  // 从服务器重新加载某项目目录树
  async function reload(projectId) {
    if (!DCServer.enabled()) return;
    try {
      const d = await DCServer.getTree(projectId);
      applyServerTree(projectId, d.tree, d.rootPath);
      syncUpdatedTime(projectId, d.tree);
      syncDataSize(projectId, d.tree);
    } catch (e) { /* 状态已在 DCServer 内记录；保留现有树 */ }
  }

  function listDir(projectId, path = '') {
    const tree = getTree(projectId);
    const node = resolveNode(tree, path);
    if (!node || node.type !== 'dir') return { path, entries: [], node: null };
    const entries = (node.children || []).slice().sort((a, b) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name, 'zh-CN');
    });
    return { path, entries, node };
  }

  function schedulePoll() {
    clearTimeout(pollTimer);
    pollTimer = null;
    if (!DCServer.enabled() || active.size === 0) return;
    pollTimer = setTimeout(async () => {
      if (inflight === 0) {
        for (const id of Array.from(active.keys())) { await reload(id); }
      }
      schedulePoll();
    }, DCServer.pollMs());
  }

  const base = makeDirMutator({
    getSource: getSourceTree,
    getRootPath,
    onChange: id => { delete cache[id]; },
  });

  // 包装写操作：本地乐观更新 + 下发服务器；失败回滚
  function withServer(localResult, projectId, serverCall, label) {
    if (!localResult.ok) return localResult;
    if (DCServer.enabled()) {
      inflight++;
      serverCall()
        .then(res => { if (!res.ok) toast(`${label}失败：${res.error}`, 'error'); })
        .catch(e => toast(`${label}失败：${e.message || '连接服务器出错'}`, 'error'))
        .then(() => { inflight--; reload(projectId); });
    }
    return localResult;
  }

  // 上传等需等待服务器结果的操作：失败时从服务器重载以撤销乐观更新
  async function withServerAsync(localResult, projectId, serverCall, label) {
    if (!localResult.ok) return localResult;
    if (!DCServer.enabled()) return localResult;
    inflight++;
    try {
      await reload(projectId);
      const res = await serverCall();
      if (!res.ok) {
        toast(`${label}失败：${res.error}`, 'error');
        delete cache[projectId];
        await reload(projectId);
        return res;
      }
      delete cache[projectId];
      await reload(projectId);
      return { ok: true };
    } catch (e) {
      const err = e.message || '连接服务器出错';
      toast(`${label}失败：${err}`, 'error');
      delete cache[projectId];
      await reload(projectId);
      return { ok: false, error: err };
    } finally {
      inflight--;
    }
  }

  const api = {
    setProvider() { /* 兼容旧接口：服务器模式下无需自定义 provider */ },
    getRootPath,
    refresh(projectId) { delete cache[projectId]; if (DCServer.enabled()) reload(projectId); return listDir(projectId, ''); },
    listDir,
    getNode(projectId, path) { return resolveNode(getTree(projectId), path); },
    countStats(projectId) {
      let dirs = 0, files = 0, bytes = 0;
      const walk = n => {
        if (n.type === 'file') { files++; bytes += n.size || 0; return; }
        dirs++;
        (n.children || []).forEach(walk);
      };
      (getTree(projectId).children || []).forEach(walk);
      return { dirs, files, bytes };
    },

    // 订阅与轮询
    subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },
    activate(projectId) {
      active.set(projectId, (active.get(projectId) || 0) + 1);
      reload(projectId);
      schedulePoll();
    },
    deactivate(projectId) {
      const n = (active.get(projectId) || 0) - 1;
      if (n <= 0) active.delete(projectId); else active.set(projectId, n);
      schedulePoll();
    },
    reload,
    restartPoll: schedulePoll,
    fileUrl(projectId, path) { return DCServer.enabled() ? DCServer.fileUrl(projectId, path) : null; },

    // 写操作（乐观 + 服务器同步）
    mkdir(projectId, dirPath, name) {
      const r = base.mkdir(projectId, dirPath, name);
      return withServer(r, projectId, () => DCServer.mkdir(projectId, dirPath, name), '新建文件夹');
    },
    rename(projectId, path, newName) {
      const r = base.rename(projectId, path, newName);
      return withServer(r, projectId, () => DCServer.rename(projectId, path, newName), '重命名');
    },
    remove(projectId, path) {
      const r = base.remove(projectId, path);
      return withServer(r, projectId, () => DCServer.remove(projectId, path), '删除');
    },
    upload(projectId, dirPath, file) {
      const r = base.upload(projectId, dirPath, file);
      return withServerAsync(r, projectId, () => DCServer.upload(projectId, dirPath, file.name, file.contentBase64 || ''), '上传');
    },
    async syncDisk(projectId, dirPath) {
      if (!DCServer.enabled()) return { ok: false, error: '服务器未连接' };
      inflight++;
      try {
        const res = await DCServer.syncDisk(projectId, dirPath);
        if (res.ok) {
          delete cache[projectId];
          await reload(projectId);
          const n = res.data?.synced || 0;
          if (n > 0) toast(`同步完成，新增 ${n} 个文件`, 'success');
          else toast('磁盘无新增文件', 'info');
        } else {
          toast(`同步失败：${res.error}`, 'error');
        }
        return res;
      } catch (e) {
        toast(`同步失败：${e.message || '连接服务器出错'}`, 'error');
        return { ok: false, error: e.message };
      } finally {
        inflight--;
      }
    },

    // 应用启动时预热：先同步 PRJ↔UUID，再拉取服务器目录树
    async init() {
      if (!DCServer.enabled()) return;
      DCServer.health().catch(() => {});
      try {
        const list = await DCServer.listProjects();
        list.forEach(p => { if (p.id) reload(p.id); });
      } catch (e) { /* 服务器不可达时保留本地树 */ }
    },
  };

  // 配置变更（如修改轮询间隔/启用状态）后重排轮询
  DCServer.subscribe(() => schedulePoll());

  return api;
})();

// 启动预热（data.jsx 已先加载，window.DC 可用）
setTimeout(() => { try { ProjectFS.init(); } catch (e) {} }, 0);

/* 服务器连接 / 轮询设置条：显示连接状态，可配置地址与轮询间隔 */
function ServerStatusBar({ inline = false }) {
  const [, force] = useState(0);
  const [open, setOpen] = useState(false);
  const cfg = DCServer.cfg();
  const [form, setForm] = useState({ baseUrl: cfg.baseUrl, pollSec: cfg.pollSec });

  useEffect(() => {
    const off = DCServer.subscribe(() => force(n => n + 1));
    DCServer.health().catch(() => {});
    return off;
  }, []);

  const st = DCServer.status();
  const live = DCServer.cfg();
  const dotColor = st.state === 'ok' ? '#21b36b' : st.state === 'connecting' ? '#d9a514' : '#e0533d';
  const label = st.state === 'ok' ? `已连接 · 每 ${live.pollSec}s 自动同步`
    : st.state === 'connecting' ? '正在连接服务器…'
    : '连接失败';

  const apply = () => {
    DCServer.setCfg({ baseUrl: (form.baseUrl || '').trim(), pollSec: Math.max(2, Number(form.pollSec) || 10) });
    DCServer.health()
      .then(() => {
        ProjectFS.init();
        if (window.OrgAssetFS?.init) window.OrgAssetFS.init();
        toast('服务器连接成功', 'info');
      })
      .catch(e => toast(`连接失败：${e.message}`, 'error'));
    setOpen(false);
  };

  const stateCls = st.state === 'ok' ? 'server-bar--ok' : st.state === 'connecting' ? 'server-bar--pending' : 'server-bar--err';

  return (
    <div
      className={'server-bar card' + (inline ? ' server-bar--inline' : '') + ' ' + stateCls}
      title={st.error || undefined}
    >
      <span className="server-bar__dot" style={{ background: dotColor, boxShadow: `0 0 0 3px ${dotColor}22` }} />
      <div className="server-bar__info">
        <span className="server-bar__label">{label}</span>
      </div>
      <div className="server-bar__actions">
        <Btn icon="refresh" sm onClick={() => {
          DCServer.health().then(() => {
            ProjectFS.init();
            if (window.OrgAssetFS?.init) window.OrgAssetFS.init();
            toast('已刷新服务器目录', 'info');
          }).catch(e => toast(`刷新失败：${e.message}`, 'error'));
        }}>立即同步</Btn>
        <Btn icon="settings" sm onClick={() => { const c = DCServer.cfg(); setForm({ baseUrl: c.baseUrl, pollSec: c.pollSec }); setOpen(true); }}>连接设置</Btn>
      </div>

      {open && (
        <Modal title="服务器连接设置" sub="配置数据中心文件服务地址与自动同步间隔" icon="settings" onClose={() => setOpen(false)}
          foot={<React.Fragment>
            <Btn onClick={() => setOpen(false)}>取消</Btn>
            <Btn variant="primary" icon="check" onClick={apply}>保存并应用</Btn>
          </React.Fragment>}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <div className="muted" style={{ fontSize: 12, marginBottom: 5 }}>服务地址（API Base URL）</div>
              <input className="input" style={{ width: '100%', fontFamily: 'var(--font-mono)' }}
                value={form.baseUrl} placeholder="http://localhost:8000"
                onChange={e => setForm(f => ({ ...f, baseUrl: e.target.value }))} />
            </div>
            <div>
              <div className="muted" style={{ fontSize: 12, marginBottom: 5 }}>自动同步间隔（秒，最小 2）</div>
              <input className="input" type="number" min={2} style={{ width: 160 }}
                value={form.pollSec} onChange={e => setForm(f => ({ ...f, pollSec: e.target.value }))} />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function ProjectDirExplorer({ project }) {
  return (
    <AssetDirExplorer
      fs={ProjectFS}
      entityId={project.id}
      header={(
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <Status s={project.status} />
          <span className="tag">{project.stage}</span>
          {project.risk === 'high' && <span className="risk-pill ghost-high">高风险</span>}
          <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
            负责人 {project.owner}<PersonRole name={project.owner} projectId={project.id} fallback="PD" />
          </span>
        </div>
      )}
    />
  );
}

const DELIVERY_TRAITS = ['新增', '节点扩容', '推理', '训练', '训推一体', '大EP'];
const PROJECT_STATUSES = ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'ARCHIVED'];

const riskTag = r => r === 'high' ? <span className="risk-pill ghost-high">高</span> : r === 'mid' ? <span className="risk-pill ghost-mid">中</span> : <span className="risk-pill ghost-low">低</span>;

function ProjectDrawer({ p, onClose, onEdit, onArchive, onResubmit }) {
  const rootPath = ProjectFS.getRootPath(p.id);
  return (
    <Drawer
      title={p.name}
      sub={<React.Fragment><span className="mono">{p.projectCode || p.id}</span><span className="dotsep"> · </span><span className="mono" style={{ fontSize: 12 }}>{rootPath}</span></React.Fragment>}
      onClose={onClose}
      width={720}
      foot={(() => {
        const st = p.status;
        const canEdit = st !== 'ARCHIVED' && st !== 'PENDING_APPROVAL';
        const canArchive = st === 'APPROVED' || st === 'REJECTED';
        const canResubmit = st === 'REJECTED';
        return (
          <React.Fragment>
            <Btn onClick={onClose}>关闭</Btn>
            {canResubmit && onResubmit && <Btn variant="primary" icon="upload" onClick={() => onResubmit(p)}>重新提交</Btn>}
            {canEdit && <Btn variant="primary" icon="edit" onClick={() => onEdit(p)}>编辑</Btn>}
            {canArchive && <Btn variant="danger" icon="archive" onClick={() => onArchive(p)}>归档</Btn>}
          </React.Fragment>
        );
      })()}
    >
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <Status s={p.status} />
        {p.stage && <span className="tag">{p.stage}</span>}
        {riskTag(p.risk)}
      </div>
      <dl className="dl" style={{ marginBottom: 16 }}>
        <dt>项目编码</dt><dd className="mono">{p.projectCode || '—'}</dd>
        <dt>投标编码</dt><dd>{p.bidCode || '—'}</dd>
        <dt>客户</dt><dd>{p.customerName || '—'}</dd>
        <dt>PD</dt><dd>{p.pdName || '—'}</dd>
        <dt>TD</dt><dd>{p.tdName || '—'}</dd>
        <dt>PCM</dt><dd>{p.pcmName || '—'}</dd>
        <dt>交付进度</dt><dd>{p.progress}%</dd>
        {p.deliveryTraits && p.deliveryTraits.length > 0 && <React.Fragment><dt>交付特点</dt><dd><div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>{p.deliveryTraits.map(t => <span key={t} className="tag">{t}</span>)}</div></dd></React.Fragment>}
        {p.description && <React.Fragment><dt>描述</dt><dd>{p.description}</dd></React.Fragment>}
      </dl>
      <ProjectDirExplorer project={p} />
    </Drawer>
  );
}

function PageAssets() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [storageStats, setStorageStats] = useState({ bytes: 0, files: 0, dirs: 0 });
  const [view, setView] = useState('table');
  const [statusF, setStatusF] = useState('全部');
  const [detail, setDetail] = useState(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [archiving, setArchiving] = useState(null);
  const [personnelOptions, setPersonnelOptions] = useState([]);
  const [personnelByName, setPersonnelByName] = useState({});
  const [roles, setRoles] = useState([]);

  const [rows, q, setQ] = useFilter(projects, ['name', 'projectCode', 'pdName', 'tdName']);

  const refresh = () => {
    setLoading(true);
    return DCServer.listProjects()
      .then(list => setProjects(list || []))
      .catch(e => toast('加载项目列表失败：' + e.message, 'error'))
      .finally(() => setLoading(false));
  };

  const refreshStorage = () => DCServer.getStorageStats()
    .then(s => setStorageStats(s))
    .catch(() => {});

  const refreshPersonnel = () => DCServer.listUserMgmt()
    .then(list => {
      const valid = (list || []).filter(p => p.username !== 'admin');
      setPersonnelOptions(valid.map(p => (p.username || '').trim()).filter(Boolean));
      const map = {};
      valid.forEach(p => { const n = (p.username || '').trim(); if (n && p.userId != null) map[n] = p.userId; });
      setPersonnelByName(map);
    })
    .catch(() => { setPersonnelOptions([]); setPersonnelByName({}); });

  const refreshRoles = () => DCServer.listRoles()
    .then(list => setRoles(list || []))
    .catch(() => setRoles([]));

  useEffect(() => {
    refresh();
    refreshStorage();
    refreshPersonnel();
    refreshRoles();
  }, []);

  useEffect(() => {
    if (creating || editing) { refreshPersonnel(); refreshRoles(); }
  }, [creating, editing]);

  const storageKpi = formatStorageKpi(storageStats.bytes);

  const createProject = async form => {
    if (!form.projectName || !form.projectName.trim()) { toast('请填写项目名称', 'error'); return false; }
    const members = (form.members || [])
      .map(m => ({ userId: m.userId, roleId: m.roleId }))
      .filter(m => m.userId != null && m.roleId != null);
    const body = {
      projectName: form.projectName.trim(),
      projectCode: (form.projectCode || '').trim() || undefined,
      bidCode: (form.bidCode || '').trim() || undefined,
      customerName: (form.customerName || '').trim() || undefined,
      pdUsername: (form.pdUsername || '').trim() || undefined,
      tdUsername: (form.tdUsername || '').trim() || undefined,
      pcmUsername: (form.pcmUsername || '').trim() || undefined,
      stage: (form.stage || '').trim() || undefined,
      description: (form.description || '').trim() || undefined,
      deliveryTraits: form.deliveryTraits && form.deliveryTraits.length ? form.deliveryTraits : undefined,
      members: members.length ? members : undefined,
    };
    const res = await DCServer.createProject(body);
    if (!res.ok) { toast('创建失败：' + res.error, 'error'); return false; }
    toast(`项目「${form.projectName.trim()}」已创建`);
    setCreating(false);
    await refresh();
    refreshStorage();
  };

  const saveEdit = async form => {
    if (!editing) return false;
    const body = {
      projectName: form.projectName?.trim() || undefined,
      pdUsername: form.pdUsername?.trim() ?? undefined,
      tdUsername: form.tdUsername?.trim() ?? undefined,
      pcmUsername: form.pcmUsername?.trim() ?? undefined,
      stage: form.stage ?? undefined,
      progress: form.progress != null ? Number(form.progress) : undefined,
      risk: form.risk || undefined,
      description: form.description ?? undefined,
      deliveryTraits: form.deliveryTraits || undefined,
    };
    const res = await DCServer.updateProject(editing.id, body);
    if (!res.ok) { toast('更新失败：' + res.error, 'error'); return false; }
    toast('项目已更新');
    setEditing(null);
    setDetail(null);
    await refresh();
  };

  const doArchive = async p => {
    const res = await DCServer.archiveProject(p.id);
    if (!res.ok) { toast('归档失败：' + res.error, 'error'); return; }
    toast(`项目「${p.name}」已归档`);
    setArchiving(null);
    setDetail(null);
    await refresh();
  };

  const doResubmit = async p => {
    const res = await DCServer.resubmitProject(p.id);
    if (!res.ok) { toast('重新提交失败：' + res.error, 'error'); return; }
    toast(`项目「${p.name}」已重新提交审批`, 'success');
    setDetail(null);
    await refresh();
  };

  const statuses = ['全部', ...PROJECT_STATUSES];
  const filtered = rows.filter(p => statusF === '全部' || p.status === statusF);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayNew = projects.filter(p => (p.createdAt || '').startsWith(todayStr)).length;
  const activeCount = projects.filter(p => p.status !== 'ARCHIVED' && p.status !== 'REJECTED').length;
  const riskCount = projects.filter(p => p.risk === 'high').length;

  const columns = [
    { key: 'name', label: '项目', render: r => (
      <div className="cell-main">
        <IconTile name="folders" />
        <div>
          <div className="cell-title">{r.name}</div>
          <div className="cell-sub"><span className="mono">{r.projectCode || '—'}</span></div>
        </div>
      </div>
    ) },
    { key: 'status', label: '状态', render: r => <Status s={r.status} /> },
    { key: 'stage', label: '阶段', render: r => r.stage ? <span className="tag">{r.stage}</span> : <span className="muted">—</span> },
    { key: 'pdName', label: 'PD', render: r => r.pdName || <span className="muted">—</span> },
    { key: 'progress', label: '交付进度', width: 150, render: r => (
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        <Bar value={r.progress} />
        <span className="mono muted" style={{ fontSize: 12, width: 32 }}>{r.progress}%</span>
      </div>
    ) },
    { key: 'risk', label: '风险', render: r => riskTag(r.risk) },
    { key: 'updatedAt', label: '更新时间', render: r => <span className="mono muted nowrap" style={{ fontSize: 12 }}>{(r.updatedAt || '').replace('T', ' ').slice(0, 16)}</span> },
    { key: 'actions', label: '操作', width: 220, render: r => {
      const st = r.status;
      const canEdit = st !== 'ARCHIVED' && st !== 'PENDING_APPROVAL';
      const canArchive = st === 'APPROVED' || st === 'REJECTED';
      const canResubmit = st === 'REJECTED';
      return (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'nowrap' }} onClick={e => e.stopPropagation()}>
          <Btn sm icon="eye" onClick={() => setDetail(r)}>详情</Btn>
          {canResubmit && <Btn sm variant="primary" icon="upload" onClick={() => doResubmit(r)}>重新提交</Btn>}
          {canEdit && <Btn sm icon="edit" onClick={() => setEditing(r)}>编辑</Btn>}
          {canArchive && <Btn sm variant="danger" icon="archive" onClick={() => setArchiving(r)}>归档</Btn>}
        </div>
      );
    } },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="项目资产" eyebrowIcon="folders"
        title="项目资产"
        center={<ServerStatusBar inline />}
        actions={<Btn variant="primary" icon="plus" sm onClick={() => setCreating(true)}>新建项目</Btn>}
      />

      <div className="kpi-grid kpi-grid-compact" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <KPI label="交付项目" value={projects.length} delta={todayNew > 0 ? `今日新增 ${todayNew}` : undefined} icon="folders" />
        <KPI label="进行中" value={activeCount} icon="checkCircle" />
        <KPI label="数据资产总量" value={storageKpi.value} unit={storageKpi.unit} delta={`${storageStats.files} 个文件`} icon="database" />
        <KPI label="高风险项目" value={riskCount} tone={riskCount > 0 ? 'risk' : undefined} icon="alert" />
      </div>

      <div className="toolbar">
        <SearchInline value={q} onChange={setQ} placeholder="搜索项目名 / 编码 / PD…" width={260} />
        <Pills options={statuses} value={statusF} onChange={setStatusF} />
        <span className="tb-spacer grow" />
        <Seg value={view} onChange={setView} options={[{ v: 'table', l: '列表' }, { v: 'grid', l: '卡片' }]} />
      </div>

      {loading ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>加载中…</div> : view === 'table' ? (
        <div className="card">
          <DataTable columns={columns} rows={filtered} rowKey="id" onRowClick={setDetail} />
          {filtered.length === 0 && <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>没有匹配的项目</div>}
        </div>
      ) : (
        <div className="grid-cards">
          {filtered.map(p => {
            const st = p.status;
            const canEdit = st !== 'ARCHIVED' && st !== 'PENDING_APPROVAL';
            const canArchive = st === 'APPROVED' || st === 'REJECTED';
            const canResubmit = st === 'REJECTED';
            return (
              <div key={p.id} className={'card hoverable lbar ' + (p.risk === 'high' ? 'red' : p.risk === 'mid' ? 'amber' : 'green')} onClick={() => setDetail(p)}>
                <div className="card-body">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                    <IconTile name="folders" size={34} />
                    <Status s={p.status} />
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-text)', marginBottom: 3 }}>{p.name}</div>
                  <div className="cell-sub" style={{ marginBottom: 14 }}><span className="mono">{p.projectCode || '—'}</span></div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
                    <Bar value={p.progress} />
                    <span className="mono muted" style={{ fontSize: 12 }}>{p.progress}%</span>
                  </div>
                  <dl className="dl" style={{ marginBottom: 12, fontSize: 12.5 }}>
                    <dt>PD</dt><dd>{p.pdName || '—'}</dd>
                    <dt>阶段</dt><dd>{p.stage || '—'}</dd>
                    <dt>风险</dt><dd>{riskTag(p.risk)}</dd>
                  </dl>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', borderTop: '1px solid var(--c-border)', paddingTop: 10 }} onClick={e => e.stopPropagation()}>
                    <Btn sm icon="eye" onClick={() => setDetail(p)}>详情</Btn>
                    {canResubmit && <Btn sm variant="primary" icon="upload" onClick={() => doResubmit(p)}>重新提交</Btn>}
                    {canEdit && <Btn sm icon="edit" onClick={() => setEditing(p)}>编辑</Btn>}
                    {canArchive && <Btn sm variant="danger" icon="archive" onClick={() => setArchiving(p)}>归档</Btn>}
                  </div>
                </div>
              </div>
            );
          })}
          {!filtered.length && <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13, gridColumn: '1 / -1' }}>没有匹配的项目</div>}
        </div>
      )}

      {detail && <ProjectDrawer p={detail} onClose={() => setDetail(null)}
        onEdit={p => { setDetail(null); setEditing(p); }}
        onArchive={p => { setDetail(null); setArchiving(p); }}
        onResubmit={doResubmit} />}

      {archiving && (
        <ConfirmModal title="归档项目" icon="archive"
          message={`确定归档项目「${archiving.name}」（${archiving.projectCode || archiving.id}）？归档后项目数据保留但不再活跃。`}
          confirmLabel="确认归档" onConfirm={() => doArchive(archiving)} onClose={() => setArchiving(null)} />
      )}

      {creating && <ProjectFormModal title="新建项目" submitLabel="创建项目"
        personnelOptions={personnelOptions} personnelByName={personnelByName} roles={roles}
        onSubmit={createProject} onClose={() => setCreating(false)} />}

      {editing && <ProjectFormModal title="编辑项目" submitLabel="保存" project={editing}
        personnelOptions={personnelOptions} personnelByName={personnelByName} roles={roles}
        onSubmit={saveEdit} onClose={() => setEditing(null)} />}
    </div>
  );
}

function ProjectFormModal({ title, submitLabel, project, personnelOptions, personnelByName, roles, onSubmit, onClose }) {
  const isEdit = !!project;
  const [form, setForm] = useState(() => ({
    projectName: project ? project.name : '',
    projectCode: project ? project.projectCode || '' : '',
    bidCode: project ? project.bidCode || '' : '',
    customerName: project ? project.customerName || '' : '',
    pdUsername: project ? project.pdName || '' : '',
    tdUsername: project ? project.tdName || '' : '',
    pcmUsername: project ? project.pcmName || '' : '',
    stage: project ? project.stage || '' : '',
    progress: project ? project.progress || 0 : 0,
    risk: project ? project.risk || 'low' : 'low',
    description: project ? project.description || '' : '',
    deliveryTraits: project ? project.deliveryTraits || [] : [],
    members: [],
  }));
  const [errors, setErrors] = useState({});
  const set = (k, v) => { setForm(s => ({ ...s, [k]: v })); setErrors(e => (e[k] ? { ...e, [k]: undefined } : e)); };

  const toggleTrait = t => {
    setForm(s => {
      const arr = s.deliveryTraits || [];
      return { ...s, deliveryTraits: arr.includes(t) ? arr.filter(x => x !== t) : [...arr, t] };
    });
  };

  const addMember = (username, roleId) => {
    const userId = personnelByName[username];
    if (userId == null) return;
    setForm(s => {
      if (s.members.some(m => m.userId === userId && m.roleId === roleId)) return s;
      return { ...s, members: [...s.members, { userId, username, roleId, roleName: (roles.find(r => r.id === roleId) || {}).roleName || '' }] };
    });
  };
  const removeMember = idx => setForm(s => ({ ...s, members: s.members.filter((_, i) => i !== idx) }));

  const submit = async () => {
    const errs = {};
    if (!form.projectName.trim()) errs.projectName = '请填写项目名称';
    if (Object.keys(errs).length) { setErrors(errs); return; }
    await onSubmit(form);
  };

  return (
    <Modal title={title} icon="folders" onClose={onClose} width={620}
      foot={<React.Fragment>
        <Btn onClick={onClose}>取消</Btn>
        <Btn variant="primary" icon="check" onClick={submit}>{submitLabel}</Btn>
      </React.Fragment>}>
      <div className="form-grid">
        <div className="form-field full">
          <label className="field-label">项目名称<span className="req">*</span></label>
          <input className="input" value={form.projectName} placeholder="如：华东区数据中心交付" onChange={e => set('projectName', e.target.value)} />
          {errors.projectName && <div className="field-error">{errors.projectName}</div>}
        </div>
        <div className="form-field">
          <label className="field-label">项目编码</label>
          <input className="input" value={form.projectCode} placeholder="如：DC-2026-SH-001" readOnly={isEdit} onChange={e => !isEdit && set('projectCode', e.target.value)} />
        </div>
        <div className="form-field">
          <label className="field-label">投标编码</label>
          <input className="input" value={form.bidCode} placeholder="选填" onChange={e => set('bidCode', e.target.value)} />
        </div>
        <div className="form-field full">
          <label className="field-label">客户名称</label>
          <input className="input" value={form.customerName} placeholder="选填" onChange={e => set('customerName', e.target.value)} />
        </div>
        <div className="form-field full">
          <label className="field-label">交付特点</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {DELIVERY_TRAITS.map(t => (
              <label key={t} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: 'pointer' }}>
                <input type="checkbox" checked={(form.deliveryTraits || []).includes(t)} onChange={() => toggleTrait(t)} />
                {t}
              </label>
            ))}
          </div>
        </div>
        <div className="form-field">
          <label className="field-label">PD</label>
          <select className="select" value={form.pdUsername} onChange={e => set('pdUsername', e.target.value)}>
            <option value="">请选择</option>
            {personnelOptions.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label className="field-label">TD</label>
          <select className="select" value={form.tdUsername} onChange={e => set('tdUsername', e.target.value)}>
            <option value="">请选择</option>
            {personnelOptions.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="form-field">
          <label className="field-label">PCM</label>
          <select className="select" value={form.pcmUsername} onChange={e => set('pcmUsername', e.target.value)}>
            <option value="">请选择</option>
            {personnelOptions.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        {isEdit && <div className="form-field">
          <label className="field-label">阶段</label>
          <input className="input" value={form.stage} placeholder="如：规划 / 施工 / 验收" onChange={e => set('stage', e.target.value)} />
        </div>}
        {isEdit && <div className="form-field">
          <label className="field-label">交付进度 (%)</label>
          <input className="input" type="number" min={0} max={100} value={form.progress} onChange={e => set('progress', e.target.value)} />
        </div>}
        {isEdit && <div className="form-field">
          <label className="field-label">风险等级</label>
          <select className="select" value={form.risk} onChange={e => set('risk', e.target.value)}>
            <option value="low">低</option>
            <option value="mid">中</option>
            <option value="high">高</option>
          </select>
        </div>}
        <div className="form-field full">
          <label className="field-label">描述</label>
          <textarea className="input" rows={3} value={form.description} placeholder="项目描述（选填）" onChange={e => set('description', e.target.value)} style={{ resize: 'vertical' }} />
        </div>

        {!isEdit && <div className="form-field full">
          <label className="field-label">项目成员</label>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
            {form.members.map((m, i) => (
              <span key={i} className="tag" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                {m.username} ({m.roleName})
                <span style={{ cursor: 'pointer', fontWeight: 700, fontSize: 14, lineHeight: 1 }} onClick={() => removeMember(i)}>×</span>
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <select className="select" id="_pm_user" style={{ flex: 1 }}>
              <option value="">选择人员</option>
              {personnelOptions.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
            <select className="select" id="_pm_role" style={{ flex: 1 }}>
              <option value="">选择角色</option>
              {roles.map(r => <option key={r.id} value={r.id}>{r.roleName}</option>)}
            </select>
            <Btn sm icon="plus" onClick={() => {
              const u = document.getElementById('_pm_user');
              const r = document.getElementById('_pm_role');
              if (u && r && u.value && r.value) { addMember(u.value, Number(r.value)); u.value = ''; r.value = ''; }
            }}>添加</Btn>
          </div>
        </div>}
      </div>
    </Modal>
  );
}

window.PageAssets = PageAssets;
window.ServerStatusBar = ServerStatusBar;
window.DELIVERY_TRAITS = DELIVERY_TRAITS;
window.ProjectFS = ProjectFS;
