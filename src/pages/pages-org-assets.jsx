/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
const { useState, useEffect, useMemo, useRef } = React;
const { KPI, PageHeader, SearchInline, Pills, Btn, DataTable, Drawer, useFilter, formatFileSize, downloadTextFile, countDirTreeStats, buildDirTreeMarkdown, makeDirMutator, toast, ConfirmModal, Icon, FileTypeIcon, OrgFormatIcon, resolveFileFormat, AssetDirExplorer, DCServer } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* pages-org-assets.jsx — 组织资产；点击资产抽屉展示目录结构（§2.1） */

const ORG_ASSET_CATS = ['标准表', '文档'];

/* ==========================================================================
   OrgAssetFS — 组织资产目录访问层（对接 /api/org/*）
   ========================================================================== */
const OrgAssetFS = (function () {
  const ENTITY = 'org';
  let cache = null;
  const subscribers = new Set();
  let active = 0;
  let loaded = false;
  let inflight = 0;
  let pollTimer = null;

  const splitPath = path => (path || '').split('/').filter(Boolean);

  function notify() { subscribers.forEach(fn => { try { fn(ENTITY); } catch (e) {} }); }

  function mockTree() {
    const meta = window.DC.orgAssetDirs;
    if (meta?.tree) return JSON.parse(JSON.stringify(meta.tree));
    return { name: '组织资产', type: 'dir', children: [] };
  }

  function getSourceTree() {
    window.DC.orgAssetDirs = window.DC.orgAssetDirs || {
      rootPath: '',
      tree: { name: '组织资产', type: 'dir', children: [] },
    };
    if (!window.DC.orgAssetDirs.tree) window.DC.orgAssetDirs.tree = { name: '组织资产', type: 'dir', children: [] };
    return window.DC.orgAssetDirs.tree;
  }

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

  function getTree() {
    if (cache) return cache;
    cache = mockTree();
    return cache;
  }

  function getRootPath() {
    return window.DC.orgAssetDirs?.rootPath || '';
  }

  function applyServerTree(serverTree, rootPath) {
    window.DC.orgAssetDirs = window.DC.orgAssetDirs || {};
    window.DC.orgAssetDirs.tree = serverTree || { name: '组织资产', type: 'dir', children: [] };
    if (rootPath) window.DC.orgAssetDirs.rootPath = rootPath;
    cache = null;
    loaded = true;
    notify();
  }

  function latestModified(tree) {
    let latest = '';
    const walk = n => {
      if (n && n.modified && n.modified > latest) latest = n.modified;
      (n && n.children || []).forEach(walk);
    };
    if (tree) walk(tree);
    return latest;
  }

  async function reload() {
    if (!DCServer.enabled()) return;
    try {
      const d = await DCServer.getOrgTree();
      applyServerTree(d.tree, d.rootPath);
    } catch (e) { /* 保留现有树 */ }
  }

  function listDir(_entityId, path = '') {
    const tree = getTree();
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
    if (!DCServer.enabled() || active <= 0) return;
    pollTimer = setTimeout(async () => {
      if (inflight === 0) await reload();
      schedulePoll();
    }, DCServer.pollMs());
  }

  const base = makeDirMutator({
    getSource: () => getSourceTree(),
    getRootPath: () => getRootPath(),
    onChange: () => { cache = null; notify(); },
  });

  function withServer(localResult, serverCall, label) {
    if (!localResult.ok) return localResult;
    if (DCServer.enabled()) {
      inflight++;
      serverCall()
        .then(res => { if (!res.ok) toast(`${label}失败：${res.error}`, 'error'); })
        .catch(e => toast(`${label}失败：${e.message || '连接服务器出错'}`, 'error'))
        .then(() => { inflight--; reload(); });
    }
    return localResult;
  }

  const api = {
    setProvider() { /* 服务器模式无需自定义 provider */ },
    getRootPath,
    refresh() { cache = null; if (DCServer.enabled()) reload(); return listDir(ENTITY, ''); },
    listDir: (_id, path) => listDir(ENTITY, path),
    getNode(_id, path) { return resolveNode(getTree(), path); },
    countStats() {
      let dirs = 0, files = 0, bytes = 0;
      const walk = n => {
        if (n.type === 'file') { files++; bytes += n.size || 0; return; }
        dirs++;
        (n.children || []).forEach(walk);
      };
      (getTree().children || []).forEach(walk);
      return { dirs, files, bytes };
    },
    subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },
    activate() { active++; reload(); schedulePoll(); },
    deactivate() { active = Math.max(0, active - 1); schedulePoll(); },
    reload,
    fileUrl(_id, path) { return DCServer.enabled() ? DCServer.orgFileUrl(path) : null; },
    mkdir(_id, dirPath, name) {
      const r = base.mkdir(ENTITY, dirPath, name);
      return withServer(r, () => DCServer.orgMkdir(dirPath, name), '新建文件夹');
    },
    rename(_id, path, newName) {
      const r = base.rename(ENTITY, path, newName);
      return withServer(r, () => DCServer.orgRename(path, newName), '重命名');
    },
    remove(_id, path) {
      const r = base.remove(ENTITY, path);
      return withServer(r, () => DCServer.orgRemove(path), '删除');
    },
    upload(_id, dirPath, file) {
      const r = base.upload(ENTITY, dirPath, file);
      return withServer(r, () => DCServer.orgUpload(dirPath, file.name, file.contentBase64 || ''), '上传');
    },
    init() {
      if (!DCServer.enabled()) return;
      DCServer.health().catch(() => {});
      reload();
    },
  };

  DCServer.subscribe(() => schedulePoll());
  setTimeout(() => { try { api.init(); } catch (e) {} }, 0);

  return api;
})();

/* 极简 Markdown 渲染（标题 / 列表 / 有序 / 引用 / 粗体 / 行内代码） */
function renderMarkdown(text) {
  const lines = (text || '').split('\n');
  const out = [];
  let list = null; // { type:'ul'|'ol', items:[] }
  const flush = () => {
    if (list) {
      out.push(list.type === 'ol'
        ? <ol key={'l' + out.length} className="md-ol">{list.items.map((it, i) => <li key={i}>{inline(it)}</li>)}</ol>
        : <ul key={'l' + out.length} className="md-ul">{list.items.map((it, i) => <li key={i}>{inline(it)}</li>)}</ul>);
      list = null;
    }
  };
  const inline = s => {
    const parts = s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).filter(x => x !== '');
    return parts.map((p, i) => {
      if (p.startsWith('**') && p.endsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
      if (p.startsWith('`') && p.endsWith('`')) return <code key={i} className="md-code">{p.slice(1, -1)}</code>;
      return <React.Fragment key={i}>{p}</React.Fragment>;
    });
  };
  lines.forEach((raw, idx) => {
    const line = raw.replace(/\s+$/, '');
    if (/^#{1,4}\s/.test(line)) {
      flush();
      const lvl = line.match(/^#+/)[0].length;
      const txt = line.replace(/^#+\s/, '');
      const H = 'h' + Math.min(lvl + 1, 5);
      out.push(React.createElement(H, { key: 'h' + idx, className: 'md-h md-h' + lvl }, inline(txt)));
    } else if (/^\s*>\s?/.test(line)) {
      flush();
      out.push(<blockquote key={'q' + idx} className="md-quote">{inline(line.replace(/^\s*>\s?/, ''))}</blockquote>);
    } else if (/^\s*\d+\.\s/.test(line)) {
      if (!list || list.type !== 'ol') { flush(); list = { type: 'ol', items: [] }; }
      list.items.push(line.replace(/^\s*\d+\.\s/, ''));
    } else if (/^\s*[-*]\s/.test(line)) {
      if (!list || list.type !== 'ul') { flush(); list = { type: 'ul', items: [] }; }
      list.items.push(line.replace(/^\s*[-*]\s/, ''));
    } else if (line.trim() === '') {
      flush();
    } else {
      flush();
      out.push(<p key={'p' + idx} className="md-p">{inline(line)}</p>);
    }
  });
  flush();
  return out;
}

let exportingOrgMd = false;

/** 导出组织资产目录结构与文件清单（Markdown，数据来自服务器目录树） */
async function exportOrgAssetsInventoryMD() {
  if (exportingOrgMd) return;
  const st = DCServer.status();
  if (!st || st.state !== 'ok') {
    toast('未连接服务器，无法导出目录结构。请确认后端已启动。', 'error');
    return;
  }
  exportingOrgMd = true;
  toast('正在从服务器拉取组织资产目录…', 'info');
  try {
    await DCServer.health();
    const d = await DCServer.getOrgTree();
    const tree = d.tree;
    const stats = countDirTreeStats(tree, true);
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const dateStr = nowStr.slice(0, 10);
    const lines = [
      '# 组织资产清单',
      '',
      `> 导出时间：${nowStr}`,
      `> 合计：${stats.dirs} 个目录，${stats.files} 个文件，${formatFileSize(stats.bytes)}`,
      '> 数据来源：服务器目录树（/api/v1/org-assets/tree）',
      '',
      '## 目录与文件',
      '',
    ];
    const treeLines = buildDirTreeMarkdown(tree, { skipWrapper: true });
    if (treeLines.length) lines.push(...treeLines);
    else lines.push('_（目录为空）_');
    if (stats.files === 0) lines.push('', '_（暂无文件）_');
    else lines.push('', `> 合计：${stats.dirs} 个目录，${stats.files} 个文件，${formatFileSize(stats.bytes)}`);

    downloadTextFile(`组织资产清单-${dateStr}.md`, lines.join('\n'));
    toast('组织资产清单已导出', 'info');
  } catch (e) {
    toast(`导出失败：${e.message || '未知错误'}`, 'error');
  } finally {
    exportingOrgMd = false;
  }
}

function orgFormatStorageKpi(bytes) {
  if (bytes < 1024) return { value: String(bytes), unit: 'B' };
  if (bytes < 1024 * 1024) return { value: (bytes / 1024).toFixed(1), unit: 'KB' };
  if (bytes < 1024 * 1024 * 1024) return { value: (bytes / (1024 * 1024)).toFixed(2), unit: 'MB' };
  if (bytes < 1024 * 1024 * 1024 * 1024) return { value: (bytes / (1024 * 1024 * 1024)).toFixed(2), unit: 'GB' };
  return { value: (bytes / (1024 * 1024 * 1024 * 1024)).toFixed(2), unit: 'TB' };
}

/* 资产文件内容展示：表格 / 文档 / 文件夹 */
function OrgAssetContent({ asset }) {
  const pathKey = asset.pathKey || asset.name;
  const content = (window.DC.orgAssetContent || {})[asset.id];
  const [serverDoc, setServerDoc] = useState(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [, fsTick] = useState(0);

  useEffect(() => {
    const off = OrgAssetFS.subscribe(() => fsTick(n => n + 1));
    OrgAssetFS.activate();
    return () => { off(); OrgAssetFS.deactivate(); };
  }, []);

  useEffect(() => {
    if (!DCServer.enabled() || asset.assetType !== 'file' || !/\.md$/i.test(pathKey)) return;
    setLoadingDoc(true);
    fetch(DCServer.orgFileUrl(pathKey))
      .then(r => r.ok ? r.text() : Promise.reject())
      .then(t => setServerDoc(t))
      .catch(() => setServerDoc(null))
      .finally(() => setLoadingDoc(false));
  }, [asset.id, pathKey]);

  if (asset.assetType === 'folder') {
    const { entries } = OrgAssetFS.listDir('org', pathKey);
    const files = entries.filter(e => e.type === 'file');
    if (!files.length) {
      return (
        <div className="org-content-empty">
          <Icon name="folder" size={28} />
          <div style={{ marginTop: 10, fontWeight: 600 }}>文件夹为空</div>
          <div style={{ marginTop: 4, fontSize: 12 }}>服务器目录尚未同步或暂无文件。</div>
        </div>
      );
    }
    return (
      <div className="org-content-folder">
        <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>文件夹内含 {files.length} 个文件（服务器）</div>
        <div className="org-folder-grid">
          {files.map(f => (
            <div key={f.name} className="org-folder-item card">
              <div className="org-folder-thumb"><FileTypeIcon format={resolveFileFormat(f.name)} size={28} /></div>
              <div className="org-folder-meta">
                <div className="org-folder-name" title={f.name}>{f.name}</div>
                <div className="cell-sub mono">{formatFileSize(f.size)} · {f.modified}</div>
              </div>
              <button className="dir-inline-act" onClick={() => {
                const url = OrgAssetFS.fileUrl('org', pathKey ? `${pathKey}/${f.name}` : f.name);
                if (url) window.open(url, '_blank');
                else toast('预览失败', 'error');
              }}><Icon name="eye" size={13} /> 预览</button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (asset.assetType === 'file' && /\.md$/i.test(pathKey)) {
    if (loadingDoc) return <div className="muted" style={{ padding: 24, textAlign: 'center' }}>正在从服务器加载文档…</div>;
    const text = serverDoc || content?.text;
    if (!text) {
      return (
        <div className="org-content-empty">
          <Icon name="file" size={28} />
          <div style={{ marginTop: 10, fontWeight: 600 }}>暂无内容预览</div>
        </div>
      );
    }
    return <div className="org-content-doc card">{renderMarkdown(text)}</div>;
  }

  if (!content) {
    return (
      <div className="org-content-empty">
        <Icon name="file" size={28} />
        <div style={{ marginTop: 10, fontWeight: 600 }}>暂无表格预览</div>
        <div style={{ marginTop: 4, fontSize: 12 }}>可从服务器下载原始文件查看。</div>
      </div>
    );
  }

  if (content.type === 'table') {
    return (
      <div className="org-content-table card">
        <table className="vs-table">
          <thead><tr>{content.columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>
            {content.rows.map((row, i) => (
              <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return null;
}

function OrgAssetDrawer({ a, onClose, onDelete }) {
  const rootPath = OrgAssetFS.getRootPath();
  const fullPath = `${rootPath}/${a.pathKey || a.name}`;
  return (
    <Drawer
      title={a.name}
      sub={`#${a.id} · ${a.format} · ${rootPath}`}
      onClose={onClose}
      width={720}
      foot={<React.Fragment>
        <Btn onClick={onClose}>关闭</Btn>
        <Btn variant="danger" icon="trash" onClick={() => {
          if (typeof onDelete === 'function') onDelete(a);
          else toast('删除功能未就绪，请刷新页面后重试', 'error');
        }}>删除</Btn>
        <Btn variant="primary" icon="download" onClick={() => {
          const url = a.fileId ? DCServer.fileDownloadUrl(a.fileId) : DCServer.orgFileUrl(a.pathKey || a.name);
          if (url) window.open(url, '_blank');
          else toast('下载失败：未连接服务器', 'error');
        }}>下载文件</Btn>
      </React.Fragment>}
    >
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <span className="tag">{a.cat}</span>
        {a.maintainer && (
          <span className="muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
            维护者 {a.maintainer}
          </span>
        )}
      </div>

      {a.description && <p className="vs-body" style={{ marginTop: 0, marginBottom: 12 }}>{a.description}</p>}

      <div className="org-file-bar">
        <OrgFormatIcon asset={a} size={18} />
        <code className="mono">{fullPath}</code>
        <span className="tb-spacer grow" />
        <span className="mono muted" style={{ fontSize: 12 }}>{formatFileSize(a.sizeBytes)} · 更新 {(a.updated || '').slice(0, 10)}</span>
      </div>

      <div className="assets-dir-pane-title" style={{ border: 0, padding: '4px 0 8px' }}>文件内容</div>
      <OrgAssetContent asset={a} />
    </Drawer>
  );
}

function PageOrgAssets() {
  const [orgAssets, setOrgAssets] = useState([]);
  const [storageStats, setStorageStats] = useState({ bytes: 0, files: 0 });
  const [cat, setCat] = useState('全部');
  const [rows, q, setQ] = useFilter(orgAssets, ['name', 'id', 'maintainer', 'format']);
  const [detail, setDetail] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [page, setPage] = useState(1);
  const uploadInputRef = React.useRef(null);

  const PAGE_SIZE = 10;
  const cats = ['全部', ...ORG_ASSET_CATS];

  const filtered = rows.filter(a => cat === '全部' || a.cat === cat);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const refreshList = () => {
    DCServer.listOrgAssets().then(setOrgAssets).catch(() => {});
  };

  const refreshStorageStats = () => {
    DCServer.getStorageStats()
      .then(s => setStorageStats(s.org || { bytes: 0, files: 0 }))
      .catch(() => {});
  };

  useEffect(() => {
    refreshList();
    refreshStorageStats();
  }, []);

  const storageKpi = orgFormatStorageKpi(storageStats.bytes);
  const ServerBar = window.ServerStatusBar;

  const requestDelete = a => setDeleting(a);

  const readFileAsB64 = file => new Promise(resolve => {
    const fr = new FileReader();
    fr.onload = () => {
      const s = String(fr.result || '');
      resolve(s.slice(s.indexOf(',') + 1));
    };
    fr.onerror = () => resolve('');
    fr.readAsDataURL(file);
  });

  const handleOrgUpload = e => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length || uploading) return;
    setUploading(true);
    Promise.all(files.map(async file => {
      const contentBase64 = await readFileAsB64(file);
      const res = await DCServer.orgUpload('', file.name, contentBase64);
      if (!res.ok) return { ok: false, file, error: res.error };
      return { ok: true, file };
    })).then(results => {
      const okCount = results.filter(r => r.ok).length;
      results.filter(r => !r.ok).forEach(r => toast(`${r.file.name}：${r.error}`, 'error'));
      if (okCount) {
        OrgAssetFS.reload();
        refreshList();
        refreshStorageStats();
        toast(`已上传 ${okCount} 个文件到组织资产目录`, 'info');
      }
    }).catch(err => toast(`上传失败：${err.message}`, 'error'))
      .finally(() => setUploading(false));
  };

  const confirmDelete = () => {
    const a = deleting;
    if (!a) return;
    const pathKey = a.pathKey || a.name;
    DCServer.orgRemove(pathKey).then(res => {
      if (res.ok) {
        OrgAssetFS.reload();
        refreshList();
        refreshStorageStats();
        setDetail(null);
        setDeleting(null);
        toast(`组织资产「${a.name}」已删除`, 'info');
      } else {
        toast(`删除失败：${res.error}`, 'error');
        setDeleting(null);
      }
    }).catch(e => {
      toast(`删除失败：${e.message}`, 'error');
      setDeleting(null);
    });
  };

  const columns = [
    { key: 'name', label: '资产', render: r => (
      <div className="cell-main">
        <OrgFormatIcon asset={r} size={30} />
        <div>
          <div className="cell-title">{r.name}</div>
          <div className="cell-sub">#{r.id} · {r.format}</div>
        </div>
      </div>
    ) },
    { key: 'cat', label: '类别', render: r => <span className="tag">{r.cat}</span> },
    { key: 'maintainer', label: '维护者', render: r => (
      <span className="muted" style={{ fontSize: 13 }}>{r.maintainer || '—'}</span>
    ) },
    { key: 'sizeBytes', label: '体量', num: true, render: r => <span className="mono">{formatFileSize(r.sizeBytes)}</span> },
    { key: 'updated', label: '更新', render: r => <span className="mono muted">{(r.updated || '').slice(0, 10)}</span> },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="组织资产" eyebrowIcon="building"
        title="组织资产"
        center={ServerBar ? <ServerBar inline /> : null}
        actions={<React.Fragment>
          <Btn icon="download" sm onClick={() => exportOrgAssetsInventoryMD()}>导出清单</Btn>
        </React.Fragment>}
      />

      <div className="kpi-grid kpi-grid-compact">
        <KPI label="组织资产" value={orgAssets.length} icon="building" />
        <KPI label="资产体量" value={storageKpi.value}
          unit={storageKpi.unit}
          delta={`${storageStats.files} 个文件`}
          icon="database" />
      </div>

      <div className="toolbar">
        <SearchInline value={q} onChange={v => { setQ(v); setPage(1); }} placeholder="搜索资产名 / 维护者…" width={260} />
        <Pills options={cats} value={cat} onChange={v => { setCat(v); setPage(1); }} />
      </div>

      <div className="card">
        <DataTable columns={columns} rows={pagedRows} rowKey="id" onRowClick={setDetail} />
        {filtered.length === 0 && <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>没有匹配的组织资产</div>}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '12px 16px', borderTop: '1px solid var(--c-border)', fontSize: 13 }}>
          <span className="muted">共 {filtered.length} 条</span>
          <button className="btn btn-sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>上一页</button>
          <span>{safePage} / {totalPages}</span>
          <button className="btn btn-sm" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>下一页</button>
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        <AssetDirExplorer
          fs={OrgAssetFS}
          entityId="org"
          header={
            <div className="muted" style={{ fontSize: 13, marginBottom: 4 }}>
              在此处浏览和管理组织资产的目录结构，支持新建文件夹、上传文件、重命名和删除。
            </div>
          }
          refreshLabel="目录已刷新"
          editable={true}
        />
      </div>

      {detail && <OrgAssetDrawer a={detail} onClose={() => setDetail(null)} onDelete={requestDelete} />}

      {deleting && (
        <ConfirmModal
          title="删除组织资产"
          icon="trash"
          message={`确定删除组织资产「${deleting.name}」（#${deleting.id}）？服务器路径 ${OrgAssetFS.getRootPath()}/${deleting.pathKey || deleting.name} 将一并删除，此操作不可恢复。`}
          confirmLabel="确认删除"
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

window.PageOrgAssets = PageOrgAssets;
window.OrgAssetFS = OrgAssetFS;
