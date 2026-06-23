/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
import ReactDOM from 'react-dom';
const { Icon, FileTypeIcon, OrgFormatIcon, resolveOrgAssetFormat, resolveFileFormat, FILE_TYPE_STYLES } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* components.jsx — 共享 UI 组件，导出到 window */
const { useState, useMemo, useRef, useEffect } = React;

/* ---- 轻量 Toast（纯 DOM，避免 Portal 依赖） ---- */
function toast(msg, type = 'success') {
  let host = document.getElementById('dc-toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'dc-toast-host';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = 'dc-toast ' + type;
  el.textContent = msg;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
  setTimeout(() => { el.classList.remove('in'); setTimeout(() => el.remove(), 220); }, 2400);
}

/* ---- 头像（按名取色） ---- */
const AV_COLORS = ['#3551d8', '#0f9d58', '#d97706', '#2563eb', '#7c3aed', '#0891b2', '#be123c', '#475569'];
function avColor(name) {
  let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AV_COLORS[h % AV_COLORS.length];
}
/** 为列表中每个人分配头像色，保证相邻项颜色不同 */
function avColorsForList(names) {
  let prev = null;
  return names.map(name => {
    let h = 0;
    for (let i = 0; i < (name || '').length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    let idx = h % AV_COLORS.length;
    if (AV_COLORS[idx] === prev) idx = (idx + 1) % AV_COLORS.length;
    prev = AV_COLORS[idx];
    return prev;
  });
}
function Avatar({ name, size = 24, maxChars, color }) {
  const isCn = /[\u4e00-\u9fa5]/.test(name || '');
  const cnLen = maxChars ?? 2;
  const label = isCn ? (name || '?').slice(-cnLen) : (name || '?').slice(0, 2).toUpperCase();
  return React.createElement('span', {
    className: 'av-sm', style: { width: size, height: size, background: color || avColor(name || '?'), fontSize: size * 0.42 },
  }, label);
}
function AvatarStack({ names, max = 4 }) {
  const shown = names.slice(0, max);
  const extra = names.length - shown.length;
  return (
    <span className="avatar-stack">
      {shown.map((n, i) => <Avatar key={i} name={n} />)}
      {extra > 0 && <span className="av-sm" style={{ background: '#e3e8ef', color: '#64748b', fontSize: 10 }}>+{extra}</span>}
    </span>
  );
}

/* ---- 状态标签映射 ---- */
const STATUS_MAP = {
  '已发布': 'solid-green', '运行中': 'solid-green', '就绪': 'solid-green', '已通过': 'solid-green', '在线': 'solid-green', '已启用': 'solid-green', '正常': 'solid-green', '已完成': 'solid-green', '已验收': 'solid-green',
  '审核中': 'solid-brand', '编排中': 'solid-brand', '构建中': 'solid-brand', '进行中': 'solid-brand', '待审批': 'solid-brand', '采集中': 'solid-brand',
  '草稿': 'tag', '未发布': 'tag', '已归档': 'tag', '离线': 'tag', '已停用': 'tag', '未开始': 'tag',
  '在途': 'solid-amber', '待处理': 'solid-amber', '降级': 'solid-amber', '需关注': 'solid-amber', '排队中': 'solid-amber',
  '阻塞': 'solid-red', '已驳回': 'solid-red', '异常': 'solid-red', '失败': 'solid-red', '逾期': 'solid-red',
};
function Status({ s }) {
  const cls = STATUS_MAP[s] || 'tag';
  return <span className={'tag ' + (cls === 'tag' ? '' : cls)}>{cls === 'solid-green' || cls === 'solid-red' ? <span style={{ width: 5, height: 5, borderRadius: 9, background: 'currentColor', display: 'inline-block' }} /> : null}{s}</span>;
}

function RoleTag({ role }) {
  if (!role || role === '—') return null;
  return <span className="tag">{role}</span>;
}
function PersonRole({ name, projectId, fallback }) {
  const role = (window.DC && window.DC.personRole(name, projectId)) || fallback;
  return <RoleTag role={role} />;
}

/* ---- 彩色图标瓦片 ---- */
function IconTile({ name, color = 'var(--c-brand)', soft = 'var(--c-brand-soft)', size = 30 }) {
  return (
    <span className="cell-ico" style={{ background: soft, color, width: size, height: size }}>
      <Icon name={name} size={size * 0.53} />
    </span>
  );
}

/* ---- KPI ---- */
function KPI({ label, value, unit, delta, deltaDir, tone, icon }) {
  return (
    <div className={'kpi' + (tone ? ' ' + tone : '')}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}{unit && <span className="unit">{unit}</span>}</div>
      {delta && <div className={'kpi-delta' + (deltaDir ? ' ' + deltaDir : '')}>
        {deltaDir === 'up' && <Icon name="arrowUp" size={11} style={{ verticalAlign: -1 }} />}
        {deltaDir === 'down' && <Icon name="arrowDown" size={11} style={{ verticalAlign: -1 }} />}
        {' '}{delta}
      </div>}
      {icon && <span className="kpi-ico"><Icon name={icon} size={20} /></span>}
    </div>
  );
}

/* ---- 进度条 ---- */
function Bar({ value, tone }) {
  const t = tone || (value >= 80 ? 'green' : value >= 40 ? '' : value >= 20 ? 'amber' : 'red');
  return <div className="bar" style={{ width: '100%' }}><span className={t ? '' : ''} style={{ width: value + '%', background: t === 'green' ? 'var(--c-success)' : t === 'amber' ? 'var(--c-warning)' : t === 'red' ? 'var(--c-danger)' : 'var(--c-brand)' }} /></div>;
}

/* ---- 页头 ---- */
function PageHeader({ title, sub, actions, center }) {
  const hasRight = center || actions;
  return (
    <div className="page-head">
      <div className="page-head__main">
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {hasRight && (
        <div className="page-head__right">
          {center && <div className="page-head__extra">{center}</div>}
          {actions && <div className="page-head__acts">{actions}</div>}
        </div>
      )}
    </div>
  );
}

/* ---- 内联搜索框 ---- */
function SearchInline({ value, onChange, placeholder, width }) {
  return (
    <label className="search-inline" style={width ? { minWidth: width } : null}>
      <Icon name="search" size={15} />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder || '搜索…'} />
    </label>
  );
}

/* ---- 分段控件 ---- */
function Seg({ options, value, onChange }) {
  return (
    <div className="seg">
      {options.map(o => {
        const v = typeof o === 'string' ? o : o.v;
        const l = typeof o === 'string' ? o : o.l;
        return <button key={v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>{l}</button>;
      })}
    </div>
  );
}

/* ---- 过滤胶囊组 ---- */
function Pills({ options, value, onChange }) {
  return (
    <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
      {options.map(o => (
        <span key={o} className={'pill' + (value === o ? ' active' : '')} onClick={() => onChange(o)}>{o}</span>
      ))}
    </div>
  );
}

/* ---- 通用按钮 ---- */
function Btn({ variant, sm, icon, iconRight, children, ...rest }) {
  const cls = 'btn' + (variant ? ' ' + variant : '') + (sm ? ' sm' : '');
  return (
    <button className={cls} {...rest}>
      {icon && <Icon name={icon} size={sm ? 13 : 15} />}
      {children}
      {iconRight && <Icon name={iconRight} size={sm ? 13 : 15} />}
    </button>
  );
}

/* ---- 通用表格 ----
   columns: [{ key, label, num, center, headCenter, width, render(row) }]
*/
function DataTable({ columns, rows, onRowClick, rowKey }) {
  const thCls = c => [c.num && 'num', (c.center || c.headCenter) && 'center'].filter(Boolean).join(' ') || undefined;
  const tdCls = c => [c.num && 'num', c.center && 'center'].filter(Boolean).join(' ') || undefined;
  return (
    <table className="vs-table">
      <thead>
        <tr>{columns.map(c => <th key={c.key} className={thCls(c)} style={c.width ? { width: c.width } : null}>{c.label}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={rowKey ? r[rowKey] : i} onClick={onRowClick ? () => onRowClick(r) : null} style={onRowClick ? { cursor: 'pointer' } : null}>
            {columns.map(c => <td key={c.key} className={tdCls(c)}>{c.render ? c.render(r) : r[c.key]}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/* ---- 抽屉 ---- */
function Drawer({ title, sub, onClose, children, foot, width }) {
  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return ReactDOM.createPortal(
    <React.Fragment>
      <div className="drawer-mask" onClick={onClose} />
      <div className="drawer" style={width ? { width } : null}>
        <div className="drawer-head">
          <div style={{ minWidth: 0, flex: 1 }}>
            {typeof title === 'string' ? (
              <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--c-text)' }}>{title}</div>
            ) : title}
            {sub && <div style={{ fontSize: 12, color: 'var(--c-text-muted)', marginTop: 4 }}>{sub}</div>}
          </div>
          <button className="icon-btn-sm" onClick={onClose}><Icon name="x" size={17} /></button>
        </div>
        <div className="drawer-body">{children}</div>
        {foot && <div className="drawer-foot">{foot}</div>}
      </div>
    </React.Fragment>,
    document.body
  );
}

/* ---- 居中模态框 ---- */
/** 删除确认：黄三角 + 红感叹号，比例与 IconTile 一致 */
function WarnAlertIcon({ size = 34 }) {
  const iconSize = Math.round(size * 0.53);
  return (
    <span className="cell-ico warn-alert-icon" style={{ width: size, height: size }}>
      <svg className="warn-alert-svg" viewBox="0 0 24 24" width={iconSize} height={iconSize} aria-hidden="true">
        <path className="warn-alert-tri" d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <path className="warn-alert-mark" d="M12 9v4" />
        <circle className="warn-alert-dot" cx="12" cy="17" r="1" />
      </svg>
    </span>
  );
}

function Modal({ title, sub, icon, iconNode, onClose, children, foot, width }) {
  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return ReactDOM.createPortal(
    <div className="modal-mask" onMouseDown={onClose}>
      <div className="modal" style={width ? { width } : null} onMouseDown={e => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
            {iconNode || (icon && <IconTile name={icon} size={34} />)}
            <div style={{ minWidth: 0 }}>
              {typeof title === 'string' ? <div className="modal-title">{title}</div> : title}
              {sub && <div className="modal-sub">{sub}</div>}
            </div>
          </div>
          <button className="icon-btn-sm" onClick={onClose}><Icon name="x" size={17} /></button>
        </div>
        <div className="modal-body">{children}</div>
        {foot && <div className="modal-foot">{foot}</div>}
      </div>
    </div>,
    document.body
  );
}

function maskSecret(value) {
  if (!value) return '未配置';
  if (value.length <= 8) return '••••••••';
  return value.slice(0, 4) + '••••' + value.slice(-4);
}

/* ---- 单个表单字段 ----
   field: { name, label, type, required, options, placeholder, hint, full, min, max }
   type: text | textarea | number | select | searchSelect | searchMultiSelect | tags | checkbox | checkboxGroup | password
*/
function FormField({ field, value, error, onChange }) {
  const { name, label, type = 'text', required, options = [], placeholder, hint, min, max } = field;
  const set = v => onChange(name, v);
  let control;
  if (type === 'textarea') {
    control = <textarea className="input" rows={field.rows || 3} value={value || ''} placeholder={placeholder} onChange={e => set(e.target.value)} style={{ resize: 'vertical', fontFamily: 'inherit' }} />;
  } else if (type === 'select') {
    control = (
      <select className="select" value={value ?? ''} onChange={e => set(e.target.value)}>
        {!required && <option value="">不限</option>}
        {required && (value === '' || value == null) && <option value="" disabled>请选择…</option>}
        {options.map(o => {
          const v = typeof o === 'string' ? o : o.v;
          const l = typeof o === 'string' ? o : o.l;
          return <option key={v} value={v}>{l}</option>;
        })}
      </select>
    );
  } else if (type === 'locationPicker') {
    control = <LocationPicker value={value || ''} onChange={set} required={required} />;
  } else if (type === 'searchSelect') {
    control = <SearchSelect value={value || ''} onChange={set} options={options} placeholder={placeholder || '搜索并选择…'} required={required} />;
  } else if (type === 'searchMultiSelect') {
    control = <SearchMultiSelect value={value || []} onChange={set} options={options} placeholder={placeholder || '搜索并添加…'} />;
  } else if (type === 'number') {
    control = <input className="input" type="number" value={value ?? ''} placeholder={placeholder} min={min} max={max} onChange={e => set(e.target.value === '' ? '' : Number(e.target.value))} />;
  } else if (type === 'tags') {
    control = <TagsInput value={value || []} onChange={set} placeholder={placeholder} options={options} />;
  } else if (type === 'checkboxGroup') {
    control = <CheckboxGroup value={value || []} onChange={set} options={options} />;
  } else if (type === 'checkbox') {
    return (
      <label className="form-check">
        <input type="checkbox" checked={!!value} onChange={e => set(e.target.checked)} />
        <span>{label}</span>
        {hint && <span className="field-hint" style={{ marginTop: 0 }}>{hint}</span>}
      </label>
    );
  } else if (type === 'password') {
    control = <input className="input" type="password" value={value || ''} placeholder={placeholder} autoComplete="off" onChange={e => set(e.target.value)} />;
  } else {
    control = <input className="input" value={value || ''} placeholder={placeholder} onChange={e => set(e.target.value)} />;
  }
  return (
    <div className={'form-field' + (field.full ? ' full' : '')}>
      <label className="field-label">{label}{required && <span className="req">*</span>}</label>
      {control}
      {error ? <div className="field-error">{error}</div> : hint && <div className="field-hint">{hint}</div>}
    </div>
  );
}

/** 项目地点展示（仅城市，系统正文字体） */
function ProjectLocationText({ value, className, style }) {
  const text = (window.displayProjectLocation || (v => v || '—'))(value);
  return (
    <span className={'location-text' + (className ? ' ' + className : '')} style={style}>
      {text}
    </span>
  );
}

/* 项目地点：省份 → 城市 二级联动 */
function LocationPicker({ value, onChange, required }) {
  const regions = window.PROJECT_REGIONS || [];
  const parse = window.parseProjectLocation || (v => ({ province: '', city: '' }));
  const format = window.formatProjectLocation || ((p, c) => (p && c ? `${p}/${c}` : ''));
  const parsed = parse(value);
  const [province, setProvince] = useState(parsed.province);
  const [city, setCity] = useState(parsed.city);

  useEffect(() => {
    const p = parse(value);
    setProvince(p.province);
    setCity(p.city);
  }, [value]);

  const cities = useMemo(() => {
    const row = regions.find(r => r.province === province);
    return row ? row.cities : [];
  }, [province, regions]);

  const onProvinceChange = prov => {
    setProvince(prov);
    const row = regions.find(r => r.province === prov);
    const nextCity = row && row.cities.length ? row.cities[0] : '';
    setCity(nextCity);
    onChange(format(prov, nextCity));
  };

  const onCityChange = c => {
    setCity(c);
    onChange(format(province, c));
  };

  return (
    <div className="location-picker" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
      <select className="select" value={province} onChange={e => onProvinceChange(e.target.value)}>
        {required && !province && <option value="" disabled>请选择省份</option>}
        {regions.map(r => <option key={r.province} value={r.province}>{r.province}</option>)}
      </select>
      <select className="select" value={city} onChange={e => onCityChange(e.target.value)} disabled={!province}>
        {required && !city && <option value="" disabled>请选择城市</option>}
        {cities.map(c => <option key={c} value={c}>{c}</option>)}
      </select>
    </div>
  );
}

/* 可搜索下拉选择（人员等） */
function SearchSelect({ value, onChange, options = [], placeholder, required }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const wrapRef = useRef(null);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return options;
    return options.filter(o => String(o).toLowerCase().includes(s));
  }, [q, options]);

  useEffect(() => {
    const onDoc = e => { if (wrapRef.current && !wrapRef.current.contains(e.target)) { setOpen(false); setQ(''); } };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const pick = v => { onChange(v); setQ(''); setOpen(false); };

  return (
    <div className="search-select" ref={wrapRef}>
      <div className={'search-select-box' + (open ? ' open' : '')}>
        <Icon name="search" size={14} className="search-select-ico" />
        <input
          className="search-select-input"
          value={open ? q : (value || '')}
          placeholder={open ? (placeholder || '搜索并选择…') : (value ? '' : (required ? '请选择…' : placeholder || '搜索并选择…'))}
          onChange={e => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => { setOpen(true); setQ(''); }}
        />
        {value && !open && (
          <button type="button" className="search-select-clear" title="清除" onClick={() => onChange('')}>
            <Icon name="x" size={13} />
          </button>
        )}
        <button type="button" className={'search-select-chev' + (open ? ' up' : '')} onClick={() => setOpen(o => !o)}>
          <Icon name="chevronDown" size={14} />
        </button>
      </div>
      {open && (
        <div className="search-select-menu">
          {filtered.length === 0
            ? <div className="search-select-empty">无匹配结果</div>
            : filtered.map(o => (
              <button key={o} type="button" className={'search-select-opt' + (o === value ? ' sel' : '')} onClick={() => pick(o)}>{o}</button>
            ))}
        </div>
      )}
    </div>
  );
}

/* 可搜索多选（人员等多选场景） */
function SearchMultiSelect({ value = [], onChange, options = [], placeholder }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const wrapRef = useRef(null);
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return options.filter(o => !value.includes(o) && (!s || String(o).toLowerCase().includes(s)));
  }, [q, options, value]);

  useEffect(() => {
    const onDoc = e => { if (wrapRef.current && !wrapRef.current.contains(e.target)) { setOpen(false); setQ(''); } };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const add = v => { if (!value.includes(v)) onChange([...value, v]); setQ(''); };
  const remove = v => onChange(value.filter(x => x !== v));

  return (
    <div className="search-multi-select" ref={wrapRef}>
      <div className={'search-multi-select-box' + (open ? ' open' : '')}>
        <Icon name="search" size={14} className="search-select-ico" />
        <div className="search-multi-chips">
          {value.map(t => (
            <span key={t} className="tag">
              {t}
              <button type="button" className="tag-x" onClick={() => remove(t)}><Icon name="x" size={11} /></button>
            </span>
          ))}
          <input
            className="search-multi-input"
            value={q}
            placeholder={value.length ? '' : (placeholder || '搜索并添加…')}
            onChange={e => { setQ(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
          />
        </div>
        <button type="button" className={'search-select-chev' + (open ? ' up' : '')} onClick={() => setOpen(o => !o)}>
          <Icon name="chevronDown" size={14} />
        </button>
      </div>
      {open && (
        <div className="search-select-menu">
          {filtered.length === 0
            ? <div className="search-select-empty">{q.trim() ? '无匹配结果' : '无可添加人员'}</div>
            : filtered.map(o => (
              <button key={o} type="button" className="search-select-opt" onClick={() => add(o)}>{o}</button>
            ))}
        </div>
      )}
    </div>
  );
}

/* 多选勾选组 */
function CheckboxGroup({ value, onChange, options = [] }) {
  const toggle = opt => {
    if (value.includes(opt)) onChange(value.filter(v => v !== opt));
    else onChange([...value, opt]);
  };
  return (
    <div className="checkbox-group">
      {options.map(opt => {
        const checked = value.includes(opt);
        return (
          <label key={opt} className={'checkbox-group-item' + (checked ? ' checked' : '')}>
            <input type="checkbox" checked={checked} onChange={() => toggle(opt)} />
            <span>{opt}</span>
          </label>
        );
      })}
    </div>
  );
}

/* 标签 / 多选输入 */
function TagsInput({ value, onChange, placeholder, options = [] }) {
  const [text, setText] = useState('');
  const add = t => { const v = (t || '').trim(); if (v && !value.includes(v)) onChange([...value, v]); setText(''); };
  return (
    <div className="tags-input">
      <div className="tags-chips">
        {value.map(t => (
          <span key={t} className="tag">{t}<button type="button" className="tag-x" onClick={() => onChange(value.filter(x => x !== t))}><Icon name="x" size={11} /></button></span>
        ))}
        <input value={text} placeholder={value.length ? '' : (placeholder || '回车添加…')}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(text); } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1)); }} />
      </div>
      {options.length > 0 && (
        <div className="tags-sugg">
          {options.filter(o => !value.includes(o)).map(o => <span key={o} className="pill" onClick={() => add(o)}>+ {o}</span>)}
        </div>
      )}
    </div>
  );
}

/* ---- 通用表单模态：schema 驱动 + 必填校验 ----
   props: title, sub, icon, fields[], initial{}, submitLabel, onSubmit(values)->bool|void, onClose
*/
function FormModal({ title, sub, icon, fields, initial, submitLabel, onClose, onSubmit }) {
  const init = useMemo(() => {
    const o = {};
    fields.forEach(f => { o[f.name] = initial && initial[f.name] !== undefined ? initial[f.name] : (f.default !== undefined ? f.default : (f.type === 'tags' || f.type === 'checkboxGroup' || f.type === 'searchMultiSelect' ? [] : f.type === 'checkbox' ? false : f.type === 'number' ? '' : '')); });
    return o;
  }, []);
  const [values, setValues] = useState(init);
  const [errors, setErrors] = useState({});
  const onChange = (name, v) => { setValues(s => ({ ...s, [name]: v })); setErrors(e => (e[name] ? { ...e, [name]: undefined } : e)); };
  const submit = () => {
    const errs = {};
    fields.forEach(f => {
      if (!f.required) return;
      const v = values[f.name];
      const empty = v == null || v === '' || (Array.isArray(v) && v.length === 0);
      if (empty) errs[f.name] = '此项为必填';
    });
    if (Object.keys(errs).length) { setErrors(errs); return; }
    const r = onSubmit(values);
    if (r !== false) onClose();
  };
  return (
    <Modal title={title} sub={sub} icon={icon} onClose={onClose} width={560}
      foot={<React.Fragment><Btn onClick={onClose}>取消</Btn><Btn variant="primary" icon="check" onClick={submit}>{submitLabel || '保存'}</Btn></React.Fragment>}>
      <div className="form-grid">
        {fields.map(f => <FormField key={f.name} field={f} value={values[f.name]} error={errors[f.name]} onChange={onChange} />)}
      </div>
    </Modal>
  );
}

/* ---- 确认对话框 ---- */
function ConfirmModal({ title, message, children, confirmLabel, cancelLabel, confirmVariant, variant, confirmIcon, icon, loading, onConfirm, onClose }) {
  return (
    <Modal title={title || '确认操作'} icon={icon || 'alert'} onClose={onClose} width={420}
      foot={<React.Fragment>
        <Btn onClick={onClose}>{cancelLabel || '取消'}</Btn>
        <Btn variant={confirmVariant || variant || 'danger'} icon={confirmIcon || 'trash'} disabled={loading} onClick={onConfirm}>{confirmLabel || '确认'}</Btn>
      </React.Fragment>}>
      {children || <p className="vs-body" style={{ margin: 0 }}>{message}</p>}
    </Modal>
  );
}

/* ---- 卡片包装 ---- */
function Card({ title, extra, children, foot, className, bodyStyle, onClick }) {
  return (
    <div className={'card' + (className ? ' ' + className : '')} onClick={onClick}>
      {(title || extra) && <div className="card-head"><span className="card-title">{title}</span>{extra}</div>}
      <div className="card-body" style={bodyStyle}>{children}</div>
      {foot && <div className="card-foot">{foot}</div>}
    </div>
  );
}

/* ==========================================================================
   FSCommandLog — 前端文件操作 → 服务器 CLI 命令日志
   --------------------------------------------------------------------------
   现阶段仅在前端记录将要在服务器执行的命令；后期对接服务器时，
   将这些命令通过后端逐条下发执行（或改为调用文件服务 API）。
   ========================================================================== */
const FSCommandLog = (function () {
  const log = [];
  const listeners = new Set();
  function emit() { listeners.forEach(l => l()); }
  return {
    push(cmd, label) {
      const d = new Date();
      const p = n => String(n).padStart(2, '0');
      log.unshift({
        cmd, label: label || '操作', status: 'pending',
        t: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`,
      });
      emit();
    },
    all() { return log.slice(); },
    clear() { log.length = 0; emit(); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
})();

/* 通用目录变更器：把前端树变更映射为服务器 CLI 命令并记录。
   - getSource(entityId)  返回“活”的源目录树（变更需持久化到该对象）
   - getRootPath(entityId) 返回根路径，用于拼接完整服务器路径
   - onChange(entityId)   变更后回调（通常用于清理访问层缓存）
   每个方法返回 { ok, cmd?, error?, newPath? }。 */
function makeDirMutator({ getSource, getRootPath, onChange }) {
  const split = p => (p || '').split('/').filter(Boolean);
  const resolve = (tree, path) => {
    if (!path) return tree;
    let cur = tree;
    for (const seg of split(path)) {
      const next = (cur.children || []).find(c => c.name === seg);
      if (!next) return null;
      cur = next;
    }
    return cur;
  };
  const nowStr = () => {
    const d = new Date(); const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  };
  const full = (entityId, path) => { const r = getRootPath(entityId); return path ? `${r}/${path}` : r; };
  const done = entityId => { if (onChange) onChange(entityId); };

  return {
    mkdir(entityId, dirPath, name) {
      name = (name || '').trim();
      if (!name) return { ok: false, error: '名称不能为空' };
      if (name.includes('/')) return { ok: false, error: '名称不能包含 /' };
      const dir = resolve(getSource(entityId), dirPath);
      if (!dir || dir.type !== 'dir') return { ok: false, error: '目录不存在' };
      if ((dir.children || []).some(c => c.name === name)) return { ok: false, error: '同名项已存在' };
      dir.children = dir.children || [];
      dir.children.push({ name, type: 'dir', children: [], modified: nowStr() });
      const rel = dirPath ? `${dirPath}/${name}` : name;
      const cmd = `mkdir -p "${full(entityId, rel)}"`;
      FSCommandLog.push(cmd, '新建文件夹');
      done(entityId);
      return { ok: true, cmd, newPath: rel };
    },
    rename(entityId, path, newName) {
      newName = (newName || '').trim();
      if (!newName) return { ok: false, error: '名称不能为空' };
      if (newName.includes('/')) return { ok: false, error: '名称不能包含 /' };
      const segs = split(path);
      const old = segs[segs.length - 1];
      if (newName === old) return { ok: true, cmd: null, newPath: path };
      const parent = resolve(getSource(entityId), segs.slice(0, -1).join('/'));
      if (!parent) return { ok: false, error: '父目录不存在' };
      const child = (parent.children || []).find(c => c.name === old);
      if (!child) return { ok: false, error: '目标不存在' };
      if ((parent.children || []).some(c => c.name === newName)) return { ok: false, error: '同名项已存在' };
      child.name = newName;
      child.modified = nowStr();
      const np = [...segs.slice(0, -1), newName].join('/');
      const cmd = `mv "${full(entityId, path)}" "${full(entityId, np)}"`;
      FSCommandLog.push(cmd, child.type === 'dir' ? '重命名文件夹' : '重命名文件');
      done(entityId);
      return { ok: true, cmd, newPath: np };
    },
    remove(entityId, path) {
      const segs = split(path);
      const name = segs[segs.length - 1];
      const parent = resolve(getSource(entityId), segs.slice(0, -1).join('/'));
      if (!parent) return { ok: false, error: '父目录不存在' };
      const idx = (parent.children || []).findIndex(c => c.name === name);
      if (idx < 0) return { ok: false, error: '目标不存在' };
      const isDir = parent.children[idx].type === 'dir';
      parent.children.splice(idx, 1);
      const cmd = isDir ? `rm -rf "${full(entityId, path)}"` : `rm -f "${full(entityId, path)}"`;
      FSCommandLog.push(cmd, isDir ? '删除文件夹' : '删除文件');
      done(entityId);
      return { ok: true, cmd };
    },
    upload(entityId, dirPath, file) {
      const dir = resolve(getSource(entityId), dirPath);
      if (!dir || dir.type !== 'dir') return { ok: false, error: '目录不存在' };
      dir.children = dir.children || [];
      const existing = dir.children.find(c => c.name === file.name);
      if (existing) { existing.size = file.size; existing.modified = nowStr(); existing.type = 'file'; }
      else dir.children.push({ name: file.name, type: 'file', size: file.size, modified: nowStr() });
      const rel = dirPath ? `${dirPath}/${file.name}` : file.name;
      const cmd = `scp "<本地>/${file.name}" "server:${full(entityId, rel)}"`;
      FSCommandLog.push(cmd, '上传文件');
      done(entityId);
      return { ok: true, cmd, newPath: rel };
    },
  };
}

/* ---- 目录浏览（项目资产 / 组织资产共用） ---- */
function formatFileSize(bytes) {
  if (bytes == null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** 触发浏览器下载文本文件（清单导出等） */
function downloadTextFile(filename, text, mime = 'text/markdown;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 统计目录树中的目录数、文件数、总字节 */
function countDirTreeStats(tree, skipWrapper = true) {
  let dirs = 0;
  let files = 0;
  let bytes = 0;
  const walk = (node, isRoot) => {
    if (isRoot && skipWrapper) {
      (node.children || []).forEach(c => walk(c, false));
      return;
    }
    if (node.type === 'file') {
      files++;
      bytes += Number(node.size) || 0;
      return;
    }
    dirs++;
    (node.children || []).forEach(c => walk(c, false));
  };
  if (tree) walk(tree, true);
  return { dirs, files, bytes };
}

/** 将目录树渲染为 Markdown 列表（目录加粗，文件含大小与修改时间） */
function buildDirTreeMarkdown(tree, { skipWrapper = true } = {}) {
  const lines = [];
  const sortKids = kids => kids.slice().sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
    return String(a.name).localeCompare(String(b.name), 'zh-CN');
  });
  const appendChildren = (parent, depth) => {
    sortKids(parent.children || []).forEach(c => {
      const indent = '  '.repeat(depth);
      if (c.type === 'dir') {
        lines.push(`${indent}- **${c.name}/**`);
        appendChildren(c, depth + 1);
      } else {
        const size = formatFileSize(c.size);
        const mod = c.modified ? ` · ${c.modified}` : '';
        lines.push(`${indent}- \`${c.name}\` (${size}${mod})`);
      }
    });
  };
  if (!tree) return lines;
  if (skipWrapper) appendChildren(tree, 0);
  else {
    lines.push(`- **${tree.name}/**`);
    appendChildren(tree, 1);
  }
  return lines;
}

function fileTypeIcon(name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (['json', 'yaml', 'yml'].includes(ext)) return 'database';
  if (['md', 'txt', 'log'].includes(ext)) return 'file';
  if (['xlsx', 'csv', 'docx', 'pdf', 'zip', 'dwg', 'jpg', 'jpeg', 'png'].includes(ext)) return 'box';
  return 'file';
}

function DirBreadcrumb({ rootPath, path, onNavigate }) {
  const parts = path ? path.split('/').filter(Boolean) : [];
  return (
    <div className="dir-breadcrumb">
      <button type="button" className="dir-crumb root" onClick={() => onNavigate('')} title={rootPath}>
        <Icon name="folder" size={14} />
        <span className="mono">{rootPath}</span>
      </button>
      {parts.map((seg, i) => {
        const sub = parts.slice(0, i + 1).join('/');
        return (
          <React.Fragment key={sub}>
            <Icon name="chevronRight" size={13} className="dir-crumb-sep" />
            <button type="button" className={'dir-crumb' + (i === parts.length - 1 ? ' cur' : '')} onClick={() => onNavigate(sub)}>{seg}</button>
          </React.Fragment>
        );
      })}
    </div>
  );
}

function DirTreeNode({ node, basePath, depth, expanded, currentPath, selectedFile, onToggle, onOpenDir, onSelectFile }) {
  const path = basePath ? `${basePath}/${node.name}` : node.name;
  const isDir = node.type === 'dir';
  const isOpen = expanded.has(path);
  const isHere = isDir && currentPath === path;

  if (!isDir) return null;

  return (
    <React.Fragment>
      <div
        className={'dir-tree-row' + (isHere ? ' here' : '')}
        style={{ paddingLeft: 8 + depth * 14 }}
        onClick={() => onOpenDir(path)}
      >
        <button type="button" className="dir-tree-toggle" onClick={e => { e.stopPropagation(); onToggle(path); }}>
          <Icon name={isOpen ? 'chevronDown' : 'chevronRight'} size={13} />
        </button>
        <Icon name="folder" size={15} className="dir-tree-ico" />
        <span className="dir-tree-name">{node.name}</span>
      </div>
      {isOpen && (node.children || []).map(child => {
        if (child.type === 'dir') {
          return (
            <DirTreeNode
              key={`${path}/${child.name}`}
              node={child}
              basePath={path}
              depth={depth + 1}
              expanded={expanded}
              currentPath={currentPath}
              selectedFile={selectedFile}
              onToggle={onToggle}
              onOpenDir={onOpenDir}
              onSelectFile={onSelectFile}
            />
          );
        }
        const filePath = `${path}/${child.name}`;
        return (
          <div
            key={filePath}
            className={'dir-tree-row file' + (selectedFile === filePath ? ' sel' : '')}
            style={{ paddingLeft: 8 + (depth + 1) * 14 + 18 }}
            onClick={() => onSelectFile(filePath, child)}
          >
            <Icon name={fileTypeIcon(child.name)} size={14} className="dir-tree-ico" />
            <span className="dir-tree-name">{child.name}</span>
          </div>
        );
      })}
    </React.Fragment>
  );
}

function AssetDirExplorer({ fs, entityId, header, refreshLabel = '目录已刷新', initialPath = '', editable = true }) {
  const [currentPath, setCurrentPath] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedMeta, setSelectedMeta] = useState(null);
  const [expanded, setExpanded] = useState(() => new Set());
  const [tick, setTick] = useState(0);
  const [modal, setModal] = useState(null);
  const [, setRev] = useState(0);
  const fileInputRef = useRef(null);
  const canEdit = editable && typeof fs.mkdir === 'function';

  // 订阅外部（服务器轮询）变更：不重挂载，仅重渲染以反映服务器侧增删
  useEffect(() => {
    if (typeof fs.subscribe !== 'function') return undefined;
    if (typeof fs.activate === 'function') fs.activate(entityId);
    const off = fs.subscribe(id => { if (!id || id === entityId) setRev(n => n + 1); });
    return () => {
      if (typeof off === 'function') off();
      if (typeof fs.deactivate === 'function') fs.deactivate(entityId);
    };
  }, [entityId]);

  const rootPath = fs.getRootPath(entityId);
  const { entries } = fs.listDir(entityId, currentPath);
  const tree = fs.getNode(entityId, '') || { name: entityId, type: 'dir', children: [] };
  const stats = fs.countStats(entityId);

  const expandAlong = path => {
    if (!path) return new Set();
    const next = new Set();
    let acc = '';
    path.split('/').filter(Boolean).forEach(seg => {
      acc = acc ? `${acc}/${seg}` : seg;
      next.add(acc);
    });
    return next;
  };

  useEffect(() => {
    setCurrentPath('');
    setSelectedFile(null);
    setSelectedMeta(null);
    fs.refresh(entityId);
    const t = fs.getNode(entityId, '') || { children: [] };
    const init = new Set();
    (t.children || []).filter(c => c.type === 'dir').forEach(c => init.add(c.name));

    if (initialPath) {
      const node = fs.getNode(entityId, initialPath);
      if (node?.type === 'dir') {
        setCurrentPath(initialPath);
        expandAlong(initialPath).forEach(p => init.add(p));
      } else if (node?.type === 'file') {
        const dir = initialPath.includes('/') ? initialPath.slice(0, initialPath.lastIndexOf('/')) : '';
        setCurrentPath(dir);
        setSelectedFile(initialPath);
        setSelectedMeta(node);
        if (dir) expandAlong(dir).forEach(p => init.add(p));
      } else {
        const dir = initialPath.includes('/') ? initialPath.slice(0, initialPath.lastIndexOf('/')) : '';
        const parent = fs.getNode(entityId, dir);
        const leaf = (parent?.children || []).find(c => c.name === initialPath.split('/').pop());
        if (leaf?.type === 'file') {
          setCurrentPath(dir);
          setSelectedFile(initialPath);
          setSelectedMeta(leaf);
          if (dir) expandAlong(dir).forEach(p => init.add(p));
        } else if (leaf?.type === 'dir' || (!leaf && !initialPath.includes('.'))) {
          setCurrentPath(initialPath);
          expandAlong(initialPath).forEach(p => init.add(p));
        }
      }
    }

    setExpanded(init);
    setTick(n => n + 1);
  }, [entityId, initialPath]);

  const toggle = path => setExpanded(prev => {
    const next = new Set(prev);
    if (next.has(path)) next.delete(path); else next.add(path);
    return next;
  });

  const openDir = path => {
    setCurrentPath(path);
    setSelectedFile(null);
    setSelectedMeta(null);
    if (!path) return;
    let acc = '';
    setExpanded(prev => {
      const next = new Set(prev);
      path.split('/').filter(Boolean).forEach(seg => {
        acc = acc ? `${acc}/${seg}` : seg;
        next.add(acc);
      });
      return next;
    });
  };

  const selectFile = (path, meta) => {
    setSelectedFile(path);
    setSelectedMeta(meta);
    const dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
    if (dir !== currentPath) setCurrentPath(dir);
  };

  const afterMutate = () => { fs.refresh(entityId); setTick(n => n + 1); };
  const parentOf = path => (path && path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '');

  const doMkdir = name => {
    const r = fs.mkdir(entityId, currentPath, name);
    if (!r.ok) { toast(r.error || '新建失败', 'error'); return false; }
    afterMutate();
    toast(`文件夹「${name}」已创建`);
    return true;
  };
  const doRename = (path, isDir, newName) => {
    const r = fs.rename(entityId, path, newName);
    if (!r.ok) { toast(r.error || '重命名失败', 'error'); return false; }
    if (selectedFile === path) { setSelectedFile(r.newPath); setSelectedMeta(m => m ? { ...m, name: newName } : m); }
    if (currentPath === path) setCurrentPath(r.newPath);
    afterMutate();
    toast('重命名成功');
    return true;
  };
  const doDelete = (path, isDir) => {
    const r = fs.remove(entityId, path);
    if (!r.ok) { toast(r.error || '删除失败', 'error'); return; }
    if (selectedFile === path || (selectedFile && selectedFile.startsWith(path + '/'))) { setSelectedFile(null); setSelectedMeta(null); }
    if (currentPath === path || currentPath.startsWith(path + '/')) openDir(parentOf(path));
    afterMutate();
    toast('删除成功', 'info');
  };
  const onPickFiles = e => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!files.length) return;
    const readAsB64 = f => new Promise(res => {
      const fr = new FileReader();
      fr.onload = () => { const s = String(fr.result || ''); res(s.slice(s.indexOf(',') + 1)); };
      fr.onerror = () => res('');
      fr.readAsDataURL(f);
    });
    Promise.all(files.map(async f => {
      const contentBase64 = await readAsB64(f);
      return fs.upload(entityId, currentPath, { name: f.name, size: f.size, contentBase64 });
    })).then(results => {
      let n = 0;
      results.forEach((r, i) => {
        if (r.ok) { n++; } else toast(`${files[i].name}：${r.error}`, 'error');
      });
      if (n) { afterMutate(); toast(`已上传 ${n} 个文件`); }
    });
  };
  const [syncing, setSyncing] = useState(false);
  const doSyncDisk = async () => {
    if (syncing || typeof fs.syncDisk !== 'function') return;
    setSyncing(true);
    try { await fs.syncDisk(entityId, currentPath); afterMutate(); } finally { setSyncing(false); }
  };
  const fileColumns = [
    { key: 'name', label: '名称', render: r => (
      <div className="cell-main">
        <IconTile name={r.type === 'dir' ? 'folder' : fileTypeIcon(r.name)} size={26} />
        <div>
          <div className="cell-title">{r.name}</div>
          <div className="cell-sub">{r.type === 'dir' ? '文件夹' : (r.name.split('.').pop() || '').toUpperCase()}</div>
        </div>
      </div>
    ) },
    { key: 'size', label: '大小', width: 84, render: r => <span className="mono muted">{r.type === 'dir' ? '—' : formatFileSize(r.size)}</span> },
    { key: 'modified', label: '修改时间', render: r => <span className="mono muted nowrap" style={{ fontSize: 12 }}>{r.modified || '—'}</span> },
  ];
  if (canEdit) {
    fileColumns.push({ key: 'act', label: '操作', width: 78, center: true, render: r => {
      const path = currentPath ? `${currentPath}/${r.name}` : r.name;
      const isDir = r.type === 'dir';
      return (
        <div className="dir-row-acts" onClick={e => e.stopPropagation()}>
          <button className="icon-btn-sm" title="重命名" onClick={() => setModal({ type: 'rename', path, name: r.name, isDir })}><Icon name="edit" size={14} /></button>
          <button className="icon-btn-sm danger" title="删除" onClick={() => setModal({ type: 'delete', path, name: r.name, isDir })}><Icon name="trash" size={14} /></button>
        </div>
      );
    } });
  }

  return (
    <div className="assets-dir-explorer" key={entityId + tick}>
      {header}
      <div className="assets-dir-stats">
        <span><Icon name="folder" size={14} /> {stats.dirs} 个文件夹</span>
        <span><Icon name="file" size={14} /> {stats.files} 个文件</span>
        <span><Icon name="database" size={14} /> {formatFileSize(stats.bytes)}</span>
        <span className="tb-spacer grow" />
        {canEdit && <input ref={fileInputRef} type="file" multiple style={{ display: 'none' }} onChange={onPickFiles} />}
        <Btn icon="refresh" sm onClick={() => { afterMutate(); toast(refreshLabel, 'info'); }}>刷新</Btn>
      </div>
      <DirBreadcrumb rootPath={rootPath} path={currentPath} onNavigate={openDir} />
      <div className="assets-dir-body assets-dir-body-drawer">
        <div className="assets-dir-tree card">
          <div className="assets-dir-pane-title">目录结构</div>
          <div className="dir-tree-scroll">
            <div className="dir-tree-row root" onClick={() => openDir('')}>
              <Icon name="folder" size={15} className="dir-tree-ico" />
              <span className="dir-tree-name">{tree.name}</span>
            </div>
            {(tree.children || []).map(child => child.type === 'dir' ? (
              <DirTreeNode
                key={child.name}
                node={child}
                basePath=""
                depth={0}
                expanded={expanded}
                currentPath={currentPath}
                selectedFile={selectedFile}
                onToggle={toggle}
                onOpenDir={openDir}
                onSelectFile={selectFile}
              />
            ) : (
              <div
                key={child.name}
                className={'dir-tree-row file' + (selectedFile === child.name ? ' sel' : '')}
                style={{ paddingLeft: 26 }}
                onClick={() => selectFile(child.name, child)}
              >
                <Icon name={fileTypeIcon(child.name)} size={14} className="dir-tree-ico" />
                <span className="dir-tree-name">{child.name}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="assets-dir-list">
          <div className="card assets-dir-table-wrap">
            <div className="assets-dir-pane-title">
              当前目录<span className="count">{entries.length}</span>
              {canEdit && <React.Fragment>
                <span className="tb-spacer grow" />
                <button className="dir-inline-act" onClick={() => setModal({ type: 'mkdir' })}><Icon name="folderPlus" size={13} /> 新建文件夹</button>
                <button className="dir-inline-act" onClick={() => fileInputRef.current && fileInputRef.current.click()}><Icon name="upload" size={13} /> 上传文件</button>
                {typeof fs.syncDisk === 'function' && <button className="dir-inline-act" disabled={syncing} onClick={doSyncDisk}><Icon name="refresh" size={13} /> {syncing ? '同步中…' : '同步磁盘文件'}</button>}
              </React.Fragment>}
            </div>
            <DataTable
              columns={fileColumns}
              rows={entries}
              rowKey="name"
              onRowClick={r => r.type === 'dir'
                ? openDir(currentPath ? `${currentPath}/${r.name}` : r.name)
                : selectFile(currentPath ? `${currentPath}/${r.name}` : r.name, r)}
            />
            {entries.length === 0 && <div style={{ padding: 24, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>此目录为空{canEdit ? '，可上传文件或新建文件夹' : ''}</div>}
          </div>
          {selectedMeta && (
            <div className="card assets-file-detail">
              <div className="assets-dir-pane-title">文件详情</div>
              <dl className="dl">
                <dt>文件名</dt><dd>{selectedMeta.name}</dd>
                <dt>完整路径</dt><dd className="mono" style={{ fontSize: 12, wordBreak: 'break-all' }}>{rootPath}/{selectedFile}</dd>
                <dt>大小</dt><dd>{formatFileSize(selectedMeta.size)}</dd>
                <dt>修改时间</dt><dd>{selectedMeta.modified || '—'}</dd>
                {selectedMeta.moduleId && <React.Fragment><dt>模块</dt><dd className="mono">{selectedMeta.moduleId}</dd></React.Fragment>}
                {selectedMeta.phase && <React.Fragment><dt>阶段</dt><dd>{selectedMeta.phase}</dd></React.Fragment>}
              </dl>
              <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <Btn icon="eye" sm onClick={() => {
                  const url = typeof fs.fileUrl === 'function' ? fs.fileUrl(entityId, selectedFile) : null;
                  if (url) window.open(url, '_blank'); else toast('预览功能待对接服务器', 'info');
                }}>预览</Btn>
                <Btn icon="download" sm onClick={() => {
                  const url = typeof fs.fileUrl === 'function' ? fs.fileUrl(entityId, selectedFile) : null;
                  if (url) window.open(url, '_blank'); else toast('下载功能待对接服务器', 'info');
                }}>下载</Btn>
                {canEdit && <React.Fragment>
                  <Btn icon="edit" sm onClick={() => setModal({ type: 'rename', path: selectedFile, name: selectedMeta.name, isDir: false })}>重命名</Btn>
                  <Btn icon="trash" sm variant="danger" onClick={() => setModal({ type: 'delete', path: selectedFile, name: selectedMeta.name, isDir: false })}>删除</Btn>
                </React.Fragment>}
              </div>
            </div>
          )}
        </div>
      </div>

      {modal?.type === 'mkdir' && (
        <FormModal
          title="新建文件夹" icon="folderPlus"
          sub={`位置：${rootPath}${currentPath ? '/' + currentPath : ''}`}
          fields={[{ name: 'name', label: '文件夹名称', required: true, full: true, placeholder: '如：输入文件' }]}
          submitLabel="创建"
          onSubmit={v => doMkdir(v.name)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'rename' && (
        <FormModal
          title={modal.isDir ? '重命名文件夹' : '重命名文件'} icon="edit"
          fields={[{ name: 'name', label: '新名称', required: true, full: true, placeholder: modal.name }]}
          initial={{ name: modal.name }}
          submitLabel="保存"
          onSubmit={v => doRename(modal.path, modal.isDir, v.name)}
          onClose={() => setModal(null)}
        />
      )}
      {modal?.type === 'delete' && (
        <ConfirmModal
          title={modal.isDir ? '删除文件夹' : '删除文件'}
          message={modal.isDir
            ? `确认删除文件夹「${modal.name}」及其全部内容？此操作将同步删除服务器上的对应文件，不可恢复。`
            : `确认删除文件「${modal.name}」？此操作将同步删除服务器上的对应文件，不可恢复。`}
          confirmLabel="删除"
          onConfirm={() => { doDelete(modal.path, modal.isDir); setModal(null); }}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}

/* ---- 简易筛选 hook ---- */
function useFilter(rows, fields) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    if (!q.trim()) return rows;
    const s = q.trim().toLowerCase();
    return rows.filter(r => fields.some(f => String(r[f] ?? '').toLowerCase().includes(s)));
  }, [rows, q]);
  return [filtered, q, setQ];
}

Object.assign(window, {
  Avatar, AvatarStack, avColor, avColorsForList, Status, IconTile, KPI, Bar, PageHeader,
  SearchInline, Seg, Pills, Btn, DataTable, Drawer, Card, useFilter, STATUS_MAP,
  RoleTag, PersonRole,
  formatFileSize, downloadTextFile, countDirTreeStats, buildDirTreeMarkdown,
  LocationPicker, ProjectLocationText, fileTypeIcon, DirBreadcrumb, DirTreeNode, AssetDirExplorer,
  FSCommandLog, makeDirMutator,
  toast, Modal, WarnAlertIcon, FormModal, FormField, SearchSelect, SearchMultiSelect, CheckboxGroup, TagsInput, ConfirmModal, maskSecret,
});
