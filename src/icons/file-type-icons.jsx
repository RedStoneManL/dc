/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
const { Icon } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* file-type-icons.jsx — 按文件格式展示的类型图标（仿常见办公软件 Logo 风格） */

const FILE_TYPE_STYLES = {
  xlsx: { label: 'XLS', accent: '#217346', soft: '#e8f5ee' },
  xls:  { label: 'XLS', accent: '#217346', soft: '#e8f5ee' },
  csv:  { label: 'CSV', accent: '#0d7a5f', soft: '#e6f6f1' },
  doc:  { label: 'DOC', accent: '#2b579a', soft: '#e8eef6' },
  docx: { label: 'DOC', accent: '#2b579a', soft: '#e8eef6' },
  md:   { label: 'MD',  accent: '#083fa1', soft: '#e8eef8' },
  markdown: { label: 'MD', accent: '#083fa1', soft: '#e8eef8' },
  pdf:  { label: 'PDF', accent: '#e74c3c', soft: '#fdecea' },
  json: { label: 'JSON', accent: '#6b4c9a', soft: '#f0ebf8' },
  yaml: { label: 'YML', accent: '#6b4c9a', soft: '#f0ebf8' },
  yml:  { label: 'YML', accent: '#6b4c9a', soft: '#f0ebf8' },
  jpg:  { label: 'JPG', accent: '#d97706', soft: '#fef3c7' },
  jpeg: { label: 'JPG', accent: '#d97706', soft: '#fef3c7' },
  png:  { label: 'PNG', accent: '#d97706', soft: '#fef3c7' },
  image: { label: 'IMG', accent: '#d97706', soft: '#fef3c7' },
  图片: { label: 'IMG', accent: '#d97706', soft: '#fef3c7' },
  folder: { label: '', accent: '#ca8a04', soft: '#fef9c3', kind: 'folder' },
  'folder-img': { label: '', accent: '#ca8a04', soft: '#fef9c3', kind: 'folder-img' },
  file: { label: 'FILE', accent: '#64748b', soft: '#f1f5f9', kind: 'file' },
};

function normalizeFileFormat(input) {
  const s = (input || '').trim().toLowerCase();
  if (!s) return 'file';
  if (s === 'markdown') return 'md';
  if (s === '图片') return 'image';
  return s;
}

/** 从组织资产记录或文件名解析格式 key */
function resolveOrgAssetFormat(asset) {
  if (!asset) return 'file';
  if (asset.assetType === 'folder' || asset.cat === '文件夹') {
    const fmt = normalizeFileFormat(asset.format);
    return fmt === 'image' || fmt === '图片' ? 'folder-img' : 'folder';
  }
  const path = (asset.pathKey || asset.name || '').toLowerCase();
  const ext = path.includes('.') ? path.split('.').pop() : '';
  if (ext) return normalizeFileFormat(ext);
  return normalizeFileFormat(asset.format) || 'file';
}

function resolveFileFormat(nameOrFormat) {
  const s = (nameOrFormat || '').trim();
  if (!s) return 'file';
  if (s.includes('.')) return normalizeFileFormat(s.split('.').pop());
  return normalizeFileFormat(s);
}

function FileTypeIcon({ format, size = 30, className }) {
  const key = normalizeFileFormat(format);
  const meta = FILE_TYPE_STYLES[key] || FILE_TYPE_STYLES.file;
  const cls = 'ftype-icon' + (className ? ' ' + className : '');

  if (meta.kind === 'folder' || meta.kind === 'folder-img') {
    return (
      <span className={cls} style={{ width: size, height: size }} title={key}>
        <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
          <path d="M4 8a2 2 0 012-2h8l2 2h10a2 2 0 012 2v16a2 2 0 01-2 2H6a2 2 0 01-2-2V8z" fill={meta.soft} stroke={meta.accent} strokeWidth="1.2" />
          <path d="M4 10h24v14a2 2 0 01-2 2H6a2 2 0 01-2-2V10z" fill={meta.accent} opacity=".92" />
          {meta.kind === 'folder-img' && (
            <g transform="translate(8 12)">
              <rect x="0" y="2" width="16" height="12" rx="1.5" fill="#fff" opacity=".95" />
              <circle cx="5" cy="6" r="1.8" fill={meta.accent} />
              <path d="M0 12l4.5-4 3 2.5L12 6l4 8H0z" fill={meta.accent} opacity=".75" />
            </g>
          )}
        </svg>
      </span>
    );
  }

  const label = meta.label.length > 4 ? meta.label.slice(0, 4) : meta.label;
  const fontSize = label.length > 3 ? 6.5 : label.length > 2 ? 7.5 : 8.5;

  return (
    <span className={cls} style={{ width: size, height: size }} title={key}>
      <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
        <path d="M7 3h13l5 5v19a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2z" fill="#fff" stroke="#dbe3ef" strokeWidth="1" />
        <path d="M20 3v5a1 1 0 001 1h5" fill="#f8fafc" stroke="#dbe3ef" strokeWidth="1" />
        <rect x="5" y="13" width="22" height="14" rx="2.5" fill={meta.accent} />
        <text x="16" y="23.5" textAnchor="middle" fill="#fff" fontSize={fontSize} fontWeight="700" fontFamily="Segoe UI, system-ui, sans-serif">{label}</text>
      </svg>
    </span>
  );
}

function OrgFormatIcon({ asset, size = 30 }) {
  return <FileTypeIcon format={resolveOrgAssetFormat(asset)} size={size} />;
}

Object.assign(window, {
  FileTypeIcon, OrgFormatIcon, resolveOrgAssetFormat, resolveFileFormat, FILE_TYPE_STYLES,
});
