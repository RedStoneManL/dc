/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
const { useState, useEffect, useMemo, useRef } = React;
const { Avatar, AvatarStack, avColor, avColorsForList, Status, IconTile, KPI, Bar, PageHeader, SearchInline, Seg, Pills, Btn, DataTable, Drawer, Card, useFilter, STATUS_MAP, RoleTag, PersonRole, formatFileSize, ProjectLocationText, LocationPicker, fileTypeIcon, DirBreadcrumb, DirTreeNode, AssetDirExplorer, FSCommandLog, makeDirMutator, toast, Modal, WarnAlertIcon, FormModal, FormField, SearchSelect, SearchMultiSelect, CheckboxGroup, TagsInput, ConfirmModal, maskSecret, Icon, FileTypeIcon, OrgFormatIcon, resolveOrgAssetFormat, resolveFileFormat, FILE_TYPE_STYLES, DCServer } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* pages-config.jsx — 配置中心：角色 / 人员 / 模型 */

/* ============ 角色配置（对接 /api/v1/roles、/api/v1/permissions）============ */

function groupPermsByDomain(perms) {
  const groups = {};
  (perms || []).forEach(p => {
    const domain = p.resourceDomain || '其他';
    if (!groups[domain]) groups[domain] = [];
    groups[domain].push(p);
  });
  return groups;
}

function PageRoles() {
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editingPerms, setEditingPerms] = useState(null);
  const [allPerms, setAllPerms] = useState([]);

  const refresh = () => {
    setLoading(true);
    return window.DCServer.listRoles()
      .then(list => { setRoles(list || []); })
      .catch(e => toast('加载角色列表失败：' + e.message, 'error'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { refresh(); }, []);

  const liveSel = sel ? roles.find(r => r.id === sel.id) || sel : null;

  const createRole = async v => {
    if (!v.roleCode || !v.roleCode.trim()) { toast('请填写角色编码', 'error'); return false; }
    if (!v.roleName || !v.roleName.trim()) { toast('请填写角色名称', 'error'); return false; }
    const res = await window.DCServer.createRole({
      roleCode: v.roleCode.trim(),
      roleName: v.roleName.trim(),
      description: (v.description || '').trim() || null,
    });
    if (!res.ok) { toast('创建失败：' + res.error, 'error'); return false; }
    toast(`角色「${v.roleName.trim()}」已创建`);
    await refresh();
  };

  const saveEdit = async v => {
    if (!editing) return false;
    const res = await window.DCServer.updateRole(editing.id, {
      roleName: v.roleName?.trim() || undefined,
      description: (v.description || '').trim() || null,
    });
    if (!res.ok) { toast('更新失败：' + res.error, 'error'); return false; }
    toast(`角色「${v.roleName || editing.roleName}」已更新`);
    setEditing(null);
    await refresh();
  };

  const openPermEditor = async role => {
    setSel(null);
    try {
      if (!allPerms.length) {
        const perms = await window.DCServer.listPermissions();
        setAllPerms(perms || []);
      }
    } catch (e) { toast('加载权限列表失败', 'error'); return; }
    const currentIds = new Set((role.permissions || []).map(p => p.id));
    setEditingPerms({ role, selectedIds: currentIds });
  };

  const savePermissions = async () => {
    if (!editingPerms) return;
    const ids = [...editingPerms.selectedIds];
    const res = await window.DCServer.setRolePermissions(editingPerms.role.id, ids);
    if (!res.ok) { toast('权限配置失败：' + res.error, 'error'); return; }
    toast(`角色「${editingPerms.role.roleName}」权限已更新`);
    setEditingPerms(null);
    await refresh();
  };

  const togglePerm = (permId) => {
    setEditingPerms(prev => {
      if (!prev) return prev;
      const next = new Set(prev.selectedIds);
      if (next.has(permId)) next.delete(permId); else next.add(permId);
      return { ...prev, selectedIds: next };
    });
  };

  const totalUsers = roles.reduce((a, r) => a + (r.userCount || 0), 0);
  const totalPerms = new Set(roles.flatMap(r => (r.permissions || []).map(p => p.id))).size;

  const createFields = [
    { name: 'roleCode', label: '角色编码', required: true, placeholder: '如：DATA_OPS（全局唯一，创建后不可修改）' },
    { name: 'roleName', label: '角色名称', required: true, placeholder: '如：数据运维' },
    { name: 'description', label: '描述', full: true, placeholder: '角色职责说明（选填）' },
  ];

  const editFields = editing ? [
    { name: 'roleName', label: '角色名称', required: true, default: editing.roleName },
    { name: 'description', label: '描述', full: true, default: editing.description || '' },
  ] : [];

  return (
    <div className="page">
      <PageHeader eyebrow="配置中心 · 角色" eyebrowIcon="shield" title="角色配置"
        actions={<Btn variant="primary" icon="plus" sm onClick={() => setCreating(true)}>新建角色</Btn>} />
      <div className="kpi-grid kpi-grid-sm" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <KPI label="角色总数" value={roles.length} icon="shield" />
        <KPI label="覆盖用户" value={totalUsers} icon="users" />
        <KPI label="权限点总数" value={totalPerms} icon="shieldCheck" />
      </div>
      <Card title="角色列表" bodyStyle={{ padding: 0, overflowX: 'auto' }}>
        {loading ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>加载中…</div> : (
        <table className="vs-table vs-table-roles">
          <thead><tr>
            <th className="roles-col-name">角色</th>
            <th>编码</th>
            <th className="roles-col-users">用户数</th>
            <th>权限数</th>
            <th>描述</th>
            <th className="roles-col-actions"></th>
          </tr></thead>
          <tbody>
            {roles.map(r => (
              <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => setSel(r)}>
                <td className="roles-col-name">
                  <div className="cell-main">
                    <IconTile name="shield" size={28} color="var(--c-brand)" soft="var(--c-brand-soft)" />
                    <div><div className="cell-title">{r.roleName}</div></div>
                  </div>
                </td>
                <td><span className="mono" style={{ fontSize: 12 }}>{r.roleCode}</span></td>
                <td className="roles-col-users"><span className="mono">{r.userCount}</span></td>
                <td><span className="mono">{(r.permissions || []).length}</span> 项</td>
                <td><span className="muted" style={{ fontSize: 12.5 }}>{r.description || '—'}</span></td>
                <td className="roles-col-actions">
                  <div className="row-actions">
                    <button className="icon-btn-sm" title="编辑" onClick={e => { e.stopPropagation(); setEditing(r); }}><Icon name="edit" size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}
      </Card>

      {liveSel && <Drawer title={liveSel.roleName} sub={`${liveSel.roleCode} · ${liveSel.userCount} 名用户`} onClose={() => setSel(null)}
        foot={<React.Fragment>
          <Btn onClick={() => setSel(null)}>关闭</Btn>
          <Btn icon="shield" onClick={() => openPermEditor(liveSel)}>配置权限</Btn>
          <Btn variant="primary" icon="edit" onClick={() => { setSel(null); setEditing(liveSel); }}>编辑</Btn>
        </React.Fragment>}>
        <div className="sec-title">基本信息</div>
        <dl className="dl person-info-dl">
          <dt>角色编码</dt><dd className="mono">{liveSel.roleCode}</dd>
          <dt>角色名称</dt><dd>{liveSel.roleName}</dd>
          <dt>描述</dt><dd>{liveSel.description || '—'}</dd>
          <dt>用户数</dt><dd>{liveSel.userCount}</dd>
        </dl>
        <div className="sec-title" style={{ marginTop: 22 }}>权限明细 <span className="count">{(liveSel.permissions || []).length}</span></div>
        {(liveSel.permissions || []).length ? (() => {
          const groups = groupPermsByDomain(liveSel.permissions);
          return Object.entries(groups).map(([domain, perms]) => (
            <div key={domain} style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-text-2)', marginBottom: 4 }}>{domain}</div>
              {perms.map(p => (
                <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 0', borderBottom: '1px solid var(--c-divider)' }}>
                  <span style={{ fontSize: 13 }}>{p.permissionName}</span>
                  <span className="mono muted" style={{ fontSize: 11 }}>{p.permissionCode}</span>
                </div>
              ))}
            </div>
          ));
        })() : <div className="muted" style={{ fontSize: 13 }}>暂无权限配置</div>}
      </Drawer>}

      {creating && <FormModal title="新建角色" sub="填写角色编码与名称" icon="shield"
        fields={createFields} submitLabel="创建角色" onSubmit={createRole} onClose={() => setCreating(false)} />}

      {editing && <FormModal title="编辑角色" sub={`编辑 ${editing.roleCode}`} icon="edit"
        fields={editFields} submitLabel="保存" onSubmit={saveEdit} onClose={() => setEditing(null)} />}

      {editingPerms && (
        <Modal title="配置权限" sub={`为「${editingPerms.role.roleName}」配置权限点`} icon="shield" onClose={() => setEditingPerms(null)} width={640}
          foot={<React.Fragment>
            <Btn onClick={() => setEditingPerms(null)}>取消</Btn>
            <Btn variant="primary" icon="check" onClick={savePermissions}>保存权限</Btn>
          </React.Fragment>}>
          <div style={{ maxHeight: 420, overflowY: 'auto' }}>
            {(() => {
              const groups = groupPermsByDomain(allPerms);
              return Object.entries(groups).map(([domain, perms]) => (
                <div key={domain} style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--c-text-2)', marginBottom: 6 }}>{domain}</div>
                  {perms.map(p => (
                    <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0', cursor: 'pointer', fontSize: 13 }}>
                      <input type="checkbox" checked={editingPerms.selectedIds.has(p.id)} onChange={() => togglePerm(p.id)} />
                      <span>{p.permissionName}</span>
                      <span className="mono muted" style={{ fontSize: 11, marginLeft: 'auto' }}>{p.permissionCode}</span>
                    </label>
                  ))}
                </div>
              ));
            })()}
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ============ 人员管理（对接 /api/v1/user-mgmt）============ */
function mapUserFromApi(u) {
  return {
    userId: u.userId,
    username: u.username,
    email: u.email || '',
    status: u.status === 1 ? '已启用' : '已停用',
    statusRaw: u.status,
    lastLoginAt: u.lastLoginAt || null,
    createdAt: u.createdAt || null,
    projectRoles: (u.projectRoles || []).map(pr => ({
      projectId: pr.projectId,
      projectName: pr.projectName,
      roleCode: pr.roleCode,
      roleName: pr.roleName,
    })),
  };
}

/** 与项目资产「更新时间」列一致：YYYY-MM-DD HH:MM + mono muted */
function formatUpdatedTime(val) {
  if (!val || val === '—') return '—';
  const s = String(val).trim();
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  if (m) return `${m[1]} ${m[2]}`;
  return s;
}
function UpdatedTime({ value, compact }) {
  const text = formatUpdatedTime(value);
  const shown = compact && text !== '—' ? text.split(' ')[0] : text;
  return <span className="mono muted" style={{ fontSize: 12 }}>{shown}</span>;
}

function PeopleTable({ rows, onRowClick }) {
  const avColors = avColorsForList(rows.map(r => r.username));
  return (
    <div className="people-table-wrap">
      <table className="vs-table vs-table-personnel">
        <colgroup>
          <col /><col /><col /><col /><col /><col />
        </colgroup>
        <thead>
          <tr>
            <th>用户名</th>
            <th>邮箱</th>
            <th>参与项目</th>
            <th className="people-col-role">角色身份</th>
            <th>状态</th>
            <th>最近登录</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => {
            const projs = (r.projectRoles && r.projectRoles.length)
              ? r.projectRoles
              : [{ projectId: '—', projectName: '—', roleCode: '—' }];
            return (
              <tr key={r.userId} className="people-group" onClick={() => onRowClick(r)}>
                <td>
                  <div className="cell-main">
                    <Avatar name={r.username} size={28} maxChars={1} color={avColors[ri]} />
                    <div>
                      <div className="cell-title">{r.username}</div>
                    </div>
                  </div>
                </td>
                <td><span className="people-dept-text">{r.email || '—'}</span></td>
                <td>
                  <div className="people-stack">
                    {projs.map(p => (
                      <div key={`${p.projectId}-${p.roleCode}-n`} className="people-stack-row">
                        {p.projectId === '—'
                          ? <span className="muted" style={{ fontSize: 12 }}>—</span>
                          : <span className="person-proj-name" title={p.projectName}>{p.projectName}</span>}
                      </div>
                    ))}
                  </div>
                </td>
                <td className="people-col-role">
                  <div className="people-stack">
                    {projs.map(p => (
                      <div key={`${p.projectId}-${p.roleCode}-r`} className="people-stack-row">
                        {p.projectId === '—'
                          ? <span className="muted" style={{ fontSize: 12 }}>—</span>
                          : <RoleTag role={p.roleName || p.roleCode} />}
                      </div>
                    ))}
                  </div>
                </td>
                <td><Status s={r.status} /></td>
                <td><UpdatedTime value={r.lastLoginAt} compact /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PagePeople() {
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleF, setRoleF] = useState('全部');
  const [selId, setSelId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [rows, q, setQ] = useFilter(people, ['username', 'email']);
  const liveSel = selId ? people.find(p => p.userId === selId) : null;

  const refresh = () => {
    setLoading(true);
    return window.DCServer.listUserMgmt()
      .then(list => {
        const mapped = (list || []).map(mapUserFromApi);
        setPeople(mapped);
      })
      .catch(e => toast('加载人员列表失败：' + e.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { refresh(); }, []);

  const openEdit = p => {
    const live = people.find(x => x.userId === p.userId) || p;
    setEditing(live);
    setSelId(null);
  };

  const saveUser = async (form, editUserId) => {
    const st = window.DCServer && window.DCServer.status && window.DCServer.status();
    if (!st || st.state !== 'ok') {
      toast('未连接后端，无法写入数据库', 'error');
      return false;
    }
    if (editUserId) {
      const payload = {};
      if (form.email !== undefined) payload.email = form.email || null;
      if (form.status !== undefined) payload.status = form.status;
      const res = await window.DCServer.updateUserMgmt(editUserId, payload);
      if (!res.ok) { toast('更新失败：' + res.error, 'error'); return false; }
      toast(`用户「${form.username}」已更新`);
    } else {
      if (!form.username || !form.username.trim()) { toast('请填写用户名', 'error'); return false; }
      if (!form.password || !form.password.trim()) { toast('请填写密码', 'error'); return false; }
      const payload = {
        username: form.username.trim(),
        password: form.password,
        email: form.email || null,
      };
      const res = await window.DCServer.createUserMgmt(payload);
      if (!res.ok) { toast('新增失败：' + res.error, 'error'); return false; }
      toast(`用户「${form.username.trim()}」已创建`);
    }
    await refresh();
  };

  const requestDelete = p => {
    setSelId(null);
    setDeleting(p);
  };
  const deleteUser = async p => {
    if (!p.userId) { toast('无法删除：缺少用户 ID', 'error'); return; }
    const res = await window.DCServer.deleteUserMgmt(p.userId);
    if (!res.ok) { toast('删除失败：' + res.error, 'error'); return; }
    toast(`用户「${p.username}」已删除`);
    setSelId(null);
    setDeleting(null);
    await refresh();
  };

  const roleNames = ['全部', ...new Set(people.flatMap(p => (p.projectRoles || []).map(pr => pr.roleName || pr.roleCode)))];
  const searched = q.trim()
    ? rows.filter(p => {
        const s = q.trim().toLowerCase();
        const projText = (p.projectRoles || []).map(pr => `${pr.projectName} ${pr.roleName}`).join(' ');
        return [p.username, p.email, projText].some(v => String(v).toLowerCase().includes(s));
      })
    : rows;
  const filtered = searched.filter(p => roleF === '全部' || (p.projectRoles || []).some(pr => (pr.roleName || pr.roleCode) === roleF));
  const enabledCount = people.filter(p => p.statusRaw === 1).length;
  const disabledCount = people.filter(p => p.statusRaw !== 1).length;

  return (
    <div className="page">
      <PageHeader eyebrow="配置中心 · 人员" eyebrowIcon="users" title="人员管理"
        actions={<Btn variant="primary" icon="plus" sm onClick={() => setCreating(true)}>新增用户</Btn>} />
      <div className="kpi-grid kpi-grid-sm" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <KPI label="人员总数" value={people.length} icon="users" />
        <KPI label="已启用" value={enabledCount} deltaDir="up" icon="checkCircle" />
        <KPI label="已停用" value={disabledCount} tone={disabledCount > 0 ? 'warn' : undefined} icon="alert" />
      </div>
      <div className="toolbar">
        <SearchInline value={q} onChange={setQ} placeholder="搜索用户名 / 邮箱 / 项目 / 角色…" width={280} />
        <Pills options={roleNames} value={roleF} onChange={setRoleF} />
      </div>
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>加载中…</div>
          : <PeopleTable rows={filtered} onRowClick={r => setSelId(r.userId)} />}
      </div>
      {liveSel && <Drawer
        title={<div className="drawer-person-head"><span className="drawer-person-name">{liveSel.username}</span></div>}
        sub={liveSel.email || ''}
        onClose={() => setSelId(null)}
        foot={<React.Fragment><Btn onClick={() => setSelId(null)}>关闭</Btn><Btn variant="danger" icon="trash" onClick={() => requestDelete(liveSel)}>删除</Btn><Btn variant="primary" icon="edit" onClick={() => openEdit(liveSel)}>编辑</Btn></React.Fragment>}>
        <div className="sec-title">用户信息</div>
        <dl className="dl person-info-dl">
          <dt>用户名</dt><dd>{liveSel.username}</dd>
          <dt>邮箱</dt><dd>{liveSel.email || '—'}</dd>
          <dt>状态</dt><dd><Status s={liveSel.status} /></dd>
          <dt>最近登录</dt><dd><UpdatedTime value={liveSel.lastLoginAt} /></dd>
          <dt>创建时间</dt><dd><UpdatedTime value={liveSel.createdAt} /></dd>
        </dl>
        <div className="sec-title" style={{ marginTop: 22 }}>参与项目 <span className="count">{(liveSel.projectRoles || []).length}</span></div>
        <div className="person-proj-drawer">
          {(liveSel.projectRoles || []).length ? (liveSel.projectRoles || []).map(p => (
            <div key={p.projectId} className="person-proj-card">
              <div className="person-proj-card-head">
                <RoleTag role={p.roleName || p.roleCode} />
              </div>
              <div className="person-proj-card-name">{p.projectName}</div>
            </div>
          )) : <div className="muted" style={{ fontSize: 13 }}>暂未关联项目</div>}
        </div>
      </Drawer>}
      {creating && <PersonFormModal
        onSubmit={saveUser}
        onClose={() => setCreating(false)} />}
      {editing && <PersonFormModal
        key={editing.userId}
        person={editing}
        onSubmit={saveUser}
        onClose={() => setEditing(null)} />}
      {deleting && (
        <Modal title="确认删除用户" iconNode={<WarnAlertIcon size={34} />} onClose={() => setDeleting(null)} width={440}
          foot={<React.Fragment>
            <Btn onClick={() => setDeleting(null)}>取消</Btn>
            <Btn variant="danger" icon="trash" onClick={() => deleteUser(deleting)}>确认删除</Btn>
          </React.Fragment>}>
          <p className="vs-body" style={{ margin: 0 }}>
            确定要删除用户「{deleting.username}」吗？将从数据库永久删除该账号及全部项目成员关联。
          </p>
        </Modal>
      )}
    </div>
  );
}

/* 新增 / 编辑用户表单：新增 = username + email + password；编辑 = email + status */
function PersonFormModal({ person, onSubmit, onClose }) {
  const isEdit = !!person;
  const [form, setForm] = useState(() => isEdit
    ? { username: person.username || '', email: person.email || '', status: person.statusRaw ?? 1 }
    : { username: '', email: '', password: '' });
  const [errors, setErrors] = useState({});

  const set = (k, v) => { setForm(s => ({ ...s, [k]: v })); setErrors(e => (e[k] ? { ...e, [k]: undefined } : e)); };

  const submit = async () => {
    const errs = {};
    if (!isEdit) {
      if (!form.username.trim()) errs.username = '请填写用户名';
      if (!form.password || !form.password.trim()) errs.password = '请填写密码';
    }
    if (Object.keys(errs).length) { setErrors(errs); return; }
    const ok = await onSubmit(form, isEdit ? person.userId : undefined);
    if (ok !== false) onClose();
  };

  return (
    <Modal title={isEdit ? '编辑用户' : '新增用户'} sub={isEdit ? '修改邮箱与状态' : '填写用户名、密码和邮箱'} icon="users" onClose={onClose} width={480}
      foot={<React.Fragment><Btn onClick={onClose}>取消</Btn><Btn variant="primary" icon="check" onClick={submit}>{isEdit ? '保存修改' : '新增用户'}</Btn></React.Fragment>}>
      <div className="form-grid">
        <div className="form-field full">
          <label className="field-label">用户名{!isEdit && <span className="req">*</span>}</label>
          <input className={'input' + (isEdit ? ' readonly' : '')} value={form.username} placeholder="如：zhangsan" readOnly={isEdit} onChange={e => !isEdit && set('username', e.target.value)} />
          {errors.username && <div className="field-error">{errors.username}</div>}
        </div>
        {!isEdit && (
          <div className="form-field full">
            <label className="field-label">密码<span className="req">*</span></label>
            <input className="input" type="password" value={form.password} placeholder="请输入密码" onChange={e => set('password', e.target.value)} />
            {errors.password && <div className="field-error">{errors.password}</div>}
          </div>
        )}
        <div className="form-field full">
          <label className="field-label">邮箱</label>
          <input className="input" value={form.email} placeholder="name@example.com" onChange={e => set('email', e.target.value)} />
        </div>
        {isEdit && (
          <div className="form-field full">
            <label className="field-label">状态</label>
            <select className="select" value={form.status} onChange={e => set('status', Number(e.target.value))}>
              <option value={1}>已启用</option>
              <option value={0}>已停用</option>
            </select>
          </div>
        )}
      </div>
    </Modal>
  );
}

/* ============ 项目配置（纯 API 驱动，对接 /api/v1/projects + /api/v1/projects/{uuid}/members）============ */

function PageProjectList() {
  const [projects, setProjects] = useState([]);
  const [personnel, setPersonnel] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [selId, setSelId] = useState(null);
  const [members, setMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [creating, setCreating] = useState(false);
  const [archiving, setArchiving] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [adding, setAdding] = useState(false);
  const [roles, setRoles] = useState([]);

  const peopleOptions = useMemo(() => personnel.map(p => ({ label: p.username, userId: p.userId })).filter(p => p.label), [personnel]);

  const refresh = () => {
    setLoading(true);
    const me = window.DCServer.getCurrentUser();
    // 管理员看全部项目；普通用户只看自己参与的
    const projP = me && me.isAdmin ? window.DCServer.listAllProjects() : window.DCServer.listProjects();
    // 优先用 /api/v1/users（PD/TD/管理员可访问），失败时降级至 user-mgmt（仅管理员）
    window.DCServer.listUsers()
      .then(r => setPersonnel((r.list || []).map(mapUserFromApi)))
      .catch(() =>
        window.DCServer.listUserMgmt()
          .then(list => setPersonnel((list || []).map(mapUserFromApi)))
          .catch(() => setPersonnel([]))
      );
    return projP
      .then(projList => setProjects(projList || []))
      .catch(e => toast('加载项目列表失败：' + e.message, 'error'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { refresh(); }, []);

  const loadMembers = async projectUuid => {
    setMembersLoading(true);
    try {
      const list = await window.DCServer.listMembers(projectUuid);
      setMembers(list || []);
    } catch (e) { toast('加载成员失败：' + e.message, 'error'); setMembers([]); }
    finally { setMembersLoading(false); }
  };

  const openDrawer = p => {
    setSelId(p.id);
    loadMembers(p.id);
  };

  const liveSel = selId ? projects.find(p => p.id === selId) : null;

  const filtered = projects.filter(p => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return [p.name, p.projectCode, p.pdName, p.tdName, p.pcmName, p.status]
      .some(v => String(v || '').toLowerCase().includes(s));
  });

  const saveProject = async form => {
    if (!editing) return false;
    const serverBody = {};
    if (form.projectName.trim() !== editing.name) serverBody.projectName = form.projectName.trim();
    if (form.contractType && form.contractType !== editing.contractType) serverBody.contractType = form.contractType;
    if (form.pdUsername !== undefined) serverBody.pdUsername = form.pdUsername || '';
    if (form.tdUsername !== undefined) serverBody.tdUsername = form.tdUsername || '';
    if (form.pcmUsername !== undefined) serverBody.pcmUsername = form.pcmUsername || '';
    const res = await window.DCServer.updateProject(editing.id, serverBody);
    if (!res.ok) { toast('更新失败：' + res.error, 'error'); return false; }
    toast('项目已更新');
    setEditing(null);
    setSelId(null);
    await refresh();
  };

  const createProject = async form => {
    const body = { projectName: form.projectName.trim(), contractType: form.contractType };
    if (form.projectCode && form.projectCode.trim()) body.projectCode = form.projectCode.trim();
    if (form.bidCode && form.bidCode.trim()) body.bidCode = form.bidCode.trim();
    if (form.customerName && form.customerName.trim()) body.customerName = form.customerName.trim();
    if (form.pdUsername) body.pdUsername = form.pdUsername;
    if (form.tdUsername) body.tdUsername = form.tdUsername;
    if (form.pcmUsername) body.pcmUsername = form.pcmUsername;
    if (form.description && form.description.trim()) body.description = form.description.trim();
    const res = await window.DCServer.createProject(body);
    if (!res.ok) { toast('新建失败：' + res.error, 'error'); return false; }
    toast('项目已创建，状态待审批');
    setCreating(false);
    await refresh();
  };

  const archiveProject = async p => {
    const res = await window.DCServer.archiveProject(p.id);
    if (!res.ok) { toast('归档失败：' + res.error, 'error'); return; }
    toast('项目已归档');
    setArchiving(null);
    setSelId(null);
    await refresh();
  };

  const resubmitProject = async p => {
    const res = await window.DCServer.resubmitProject(p.id);
    if (!res.ok) { toast('重新提交失败：' + res.error, 'error'); return; }
    toast('已重新提交审批');
    setSelId(null);
    await refresh();
  };

  const [deleting, setDeleting] = useState(null);

  const deleteProject = async p => {
    const res = await window.DCServer.deleteProject(p.id);
    if (!res.ok) { toast('删除失败：' + res.error, 'error'); return; }
    toast(`项目「${p.name}」已删除`);
    setDeleting(null);
    setSelId(null);
    await refresh();
  };

  const confirmRemoveMember = async () => {
    const m = removing;
    if (!m || !liveSel) return;
    const res = await window.DCServer.removeMember(liveSel.id, m.userProjectRoleId);
    if (!res.ok) { toast('移除失败：' + res.error, 'error'); return; }
    toast('成员已移除');
    setRemoving(null);
    await loadMembers(liveSel.id);
  };

  const openAddMember = async () => {
    if (!roles.length) {
      try {
        const r = await window.DCServer.listRoles();
        setRoles(r || []);
      } catch (e) { toast('加载角色列表失败', 'error'); }
    }
    setAdding(true);
  };

  const submitAddMember = async (userId, roleId) => {
    if (!liveSel) return;
    const res = await window.DCServer.addMember(liveSel.id, userId, roleId);
    if (!res.ok) { toast('添加成员失败：' + res.error, 'error'); return false; }
    toast('成员已添加');
    setAdding(false);
    await loadMembers(liveSel.id);
  };

  const statusCounts = useMemo(() => {
    const c = {};
    projects.forEach(p => { c[p.status] = (c[p.status] || 0) + 1; });
    return c;
  }, [projects]);

  return (
    <div className="page">
      <PageHeader eyebrow="项目管理 · 项目" eyebrowIcon="folders" title="项目列表"
        actions={<React.Fragment>
          <Btn icon="folders" sm onClick={() => { location.hash = 'assets'; }}>打开项目资产</Btn>
          <Btn variant="primary" icon="plus" sm onClick={() => setCreating(true)}>新建项目</Btn>
        </React.Fragment>} />
      <div className="kpi-grid kpi-grid-sm" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <KPI label="项目总数" value={projects.length} icon="folders" />
        <KPI label="待审批" value={statusCounts['PENDING_APPROVAL'] || 0} icon="alert" />
        <KPI label="已审批" value={statusCounts['APPROVED'] || 0} icon="checkCircle" />
      </div>
      <div className="toolbar">
        <SearchInline value={q} onChange={setQ} placeholder="搜索项目名 / 编码 / PD / TD…" width={280} />
      </div>
      <Card title="项目列表" bodyStyle={{ padding: 0, overflowX: 'auto' }}>
        {loading ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>加载中…</div> : (
        <table className="vs-table vs-table-projects">
          <thead><tr>
            <th>项目名称</th>
            <th>项目编码</th>
            <th>PD</th>
            <th>TD</th>
            <th>PCM</th>
            <th>状态</th>
            <th>更新时间</th>
            <th></th>
          </tr></thead>
          <tbody>
            {filtered.map(r => (
              <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => openDrawer(r)}>
                <td><div className="cell-main"><IconTile name="folders" size={28} /><div className="cell-title">{r.name}</div></div></td>
                <td><span className="mono" style={{ fontSize: 12 }}>{r.projectCode || '—'}</span></td>
                <td><span style={{ fontSize: 13 }}>{r.pdName || '—'}</span></td>
                <td><span style={{ fontSize: 13 }}>{r.tdName || '—'}</span></td>
                <td><span style={{ fontSize: 13 }}>{r.pcmName || '—'}</span></td>
                <td><Status s={r.status} /></td>
                <td><UpdatedTime value={r.updatedAt} compact /></td>
                <td><div className="row-actions"><button className="icon-btn-sm" title="编辑" onClick={e => { e.stopPropagation(); setEditing(r); }}><Icon name="edit" size={14} /></button></div></td>
              </tr>
            ))}
            {!filtered.length && <tr><td colSpan={8} style={{ textAlign: 'center', padding: 40, color: 'var(--c-text-muted)', fontSize: 13 }}>暂无项目</td></tr>}
          </tbody>
        </table>
        )}
      </Card>

      {liveSel && <Drawer title={liveSel.name} sub={liveSel.projectCode ? '编码 ' + liveSel.projectCode : ''}
        onClose={() => { setSelId(null); setMembers([]); }}
        foot={(() => {
          const me = window.DCServer.getCurrentUser();
          const canDelete = liveSel.status === 'PENDING_APPROVAL' && me && liveSel.creatorId === me.userId;
          return (
            <React.Fragment>
              <Btn onClick={() => { setSelId(null); setMembers([]); }}>关闭</Btn>
              {canDelete && (
                <Btn variant="danger" icon="trash" onClick={() => setDeleting(liveSel)}>删除项目</Btn>
              )}
              {liveSel.status === 'REJECTED' && (
                <Btn icon="refresh" onClick={() => resubmitProject(liveSel)}>重新提交</Btn>
              )}
              {liveSel.status === 'APPROVED' && (
                <Btn variant="danger" icon="archive" onClick={() => { setSelId(null); setArchiving(liveSel); }}>归档</Btn>
              )}
              <Btn variant="primary" icon="edit" onClick={() => { setSelId(null); setEditing(liveSel); }}>编辑</Btn>
            </React.Fragment>
          );
        })()}>
        <div className="sec-title">项目信息</div>
        <dl className="dl person-info-dl">
          <dt>合同类型</dt><dd>{liveSel.contractType || '—'}</dd>
          <dt>项目编码</dt><dd className="mono">{liveSel.projectCode || '—'}</dd>
          <dt>投标编码</dt><dd className="mono">{liveSel.bidCode || '—'}</dd>
          <dt>客户名称</dt><dd>{liveSel.customerName || '—'}</dd>
          <dt>PD</dt><dd>{liveSel.pdName || '—'}</dd>
          <dt>TD</dt><dd>{liveSel.tdName || '—'}</dd>
          <dt>PCM</dt><dd>{liveSel.pcmName || '—'}</dd>
          <dt>状态</dt><dd><Status s={liveSel.status} /></dd>
          <dt>目录路径</dt><dd className="mono" style={{ fontSize: 12, wordBreak: 'break-all' }}>{liveSel.rootPath || '—'}</dd>
          <dt>更新时间</dt><dd><UpdatedTime value={liveSel.updatedAt} /></dd>
        </dl>
        <div className="sec-title" style={{ marginTop: 22, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>项目成员 <span className="count">{members.length}</span></span>
          <Btn icon="plus" sm onClick={openAddMember}>添加成员</Btn>
        </div>
        <div className="person-proj-drawer">
          {membersLoading ? <div className="muted" style={{ fontSize: 13 }}>加载中…</div>
            : members.length ? members.map(m => (
            <div key={m.userProjectRoleId} className="person-proj-card">
              <div className="person-proj-card-head">
                <span className="person-proj-card-name">{m.username}</span>
                {m.roleName ? <RoleTag role={m.roleName} /> : null}
                <button type="button" className="icon-btn-sm" title="移除此成员"
                  onClick={() => setRemoving({ username: m.username, userProjectRoleId: m.userProjectRoleId })}>
                  <Icon name="trash" size={14} />
                </button>
              </div>
            </div>
          )) : <div className="muted" style={{ fontSize: 13 }}>暂未配置项目成员</div>}
        </div>
      </Drawer>}

      {creating && <ProjectCreateModal peopleOptions={peopleOptions}
        onSubmit={createProject} onClose={() => setCreating(false)} />}

      {editing && <ProjectEditModal project={editing} peopleOptions={peopleOptions}
        onSubmit={saveProject} onClose={() => setEditing(null)} />}

      {archiving && (
        <Modal title="确认归档项目" icon="archive" onClose={() => setArchiving(null)} width={420}
          foot={<React.Fragment>
            <Btn onClick={() => setArchiving(null)}>取消</Btn>
            <Btn variant="danger" icon="archive" onClick={() => archiveProject(archiving)}>确认归档</Btn>
          </React.Fragment>}>
          <p className="vs-body" style={{ margin: 0 }}>确定要归档项目「{archiving.name}」吗？归档后项目转为只读、不再参与日常流转（目录与文件保留）。</p>
        </Modal>
      )}

      {removing && (
        <Modal title="移除项目成员" icon="alert" onClose={() => setRemoving(null)} width={420}
          foot={<React.Fragment>
            <Btn onClick={() => setRemoving(null)}>取消</Btn>
            <Btn variant="danger" icon="trash" onClick={confirmRemoveMember}>确认移除</Btn>
          </React.Fragment>}>
          <p className="vs-body" style={{ margin: 0 }}>确定将「{removing.username}」从项目中移除？仅解除关联，人员账号仍保留。</p>
        </Modal>
      )}

      {deleting && (
        <Modal title="删除项目" icon="trash" onClose={() => setDeleting(null)} width={420}
          foot={<React.Fragment>
            <Btn onClick={() => setDeleting(null)}>取消</Btn>
            <Btn variant="danger" icon="trash" onClick={() => deleteProject(deleting)}>确认删除</Btn>
          </React.Fragment>}>
          <p className="vs-body" style={{ margin: 0 }}>确定删除项目「{deleting.name}」？该操作不可恢复，项目目录及所有文件将一并删除。</p>
        </Modal>
      )}

      {adding && liveSel && <AddMemberModal peopleOptions={peopleOptions} roles={roles}
        onSubmit={submitAddMember} onClose={() => setAdding(false)} />}
    </div>
  );
}

function ProjectEditModal({ project, peopleOptions, onSubmit, onClose }) {
  const [form, setForm] = useState(() => ({
    projectName: project.name || '',
    contractType: project.contractType || '',
    projectCode: project.projectCode || '',
    pdUsername: project.pdName || '',
    tdUsername: project.tdName || '',
    pcmUsername: project.pcmName || '',
  }));
  const [errors, setErrors] = useState({});
  const set = (k, v) => { setForm(s => ({ ...s, [k]: v })); setErrors(e => (e[k] ? { ...e, [k]: undefined } : e)); };
  const usernames = useMemo(() => peopleOptions.map(p => p.label), [peopleOptions]);

  const submit = async () => {
    const errs = {};
    if (!form.projectName.trim()) errs.projectName = '请填写项目名称';
    if (Object.keys(errs).length) { setErrors(errs); return; }
    const ok = await onSubmit(form);
    if (ok !== false) onClose();
  };

  return (
    <Modal title="编辑项目" icon="edit" onClose={onClose} width={520}
      foot={<React.Fragment>
        <Btn onClick={onClose}>取消</Btn>
        <Btn variant="primary" icon="check" onClick={submit}>保存</Btn>
      </React.Fragment>}>
      <div className="form-grid">
        <div className="form-field full">
          <label className="field-label">项目名称<span className="req">*</span></label>
          <input className="input" value={form.projectName} onChange={e => set('projectName', e.target.value)} />
          {errors.projectName && <div className="field-error">{errors.projectName}</div>}
        </div>
        <div className="form-field full">
          <label className="field-label">合同类型</label>
          <select className="select" value={form.contractType} onChange={e => set('contractType', e.target.value)}>
            <option value="">未设置</option>
            <option value="预销售合同">预销售合同</option>
            <option value="标准合同">标准合同</option>
          </select>
        </div>
        <div className="form-field full">
          <label className="field-label">项目编码</label>
          <input className="input readonly" value={form.projectCode} readOnly />
        </div>
        <div className="form-field">
          <label className="field-label">项目 PD</label>
          <SearchSelect value={form.pdUsername} options={usernames} placeholder="搜索人员…" onChange={v => set('pdUsername', v)} />
        </div>
        <div className="form-field">
          <label className="field-label">项目 TD</label>
          <SearchSelect value={form.tdUsername} options={usernames} placeholder="搜索人员…" onChange={v => set('tdUsername', v)} />
        </div>
        <div className="form-field">
          <label className="field-label">项目 PCM</label>
          <SearchSelect value={form.pcmUsername} options={usernames} placeholder="搜索人员…" onChange={v => set('pcmUsername', v)} />
        </div>
      </div>
    </Modal>
  );
}

function ProjectCreateModal({ peopleOptions, onSubmit, onClose }) {
  const [form, setForm] = useState({
    projectName: '', contractType: '', projectCode: '', bidCode: '', customerName: '',
    pdUsername: '', tdUsername: '', pcmUsername: '', description: '',
  });
  const [errors, setErrors] = useState({});
  const set = (k, v) => { setForm(s => ({ ...s, [k]: v })); setErrors(e => (e[k] ? { ...e, [k]: undefined } : e)); };
  const usernames = useMemo(() => peopleOptions.map(p => p.label), [peopleOptions]);

  const submit = async () => {
    const errs = {};
    if (!form.projectName.trim()) errs.projectName = '请填写项目名称';
    if (!form.contractType) errs.contractType = '请选择合同类型';
    if (Object.keys(errs).length) { setErrors(errs); return; }
    const ok = await onSubmit(form);
    if (ok !== false) onClose();
  };

  return (
    <Modal title="新建项目" icon="plus" onClose={onClose} width={520}
      foot={<React.Fragment>
        <Btn onClick={onClose}>取消</Btn>
        <Btn variant="primary" icon="check" onClick={submit}>创建</Btn>
      </React.Fragment>}>
      <div className="form-grid">
        <div className="form-field full">
          <label className="field-label">项目名称<span className="req">*</span></label>
          <input className="input" value={form.projectName} onChange={e => set('projectName', e.target.value)} />
          {errors.projectName && <div className="field-error">{errors.projectName}</div>}
        </div>
        <div className="form-field full">
          <label className="field-label">合同类型<span className="req">*</span></label>
          <select className="select" value={form.contractType} onChange={e => set('contractType', e.target.value)}>
            <option value="">请选择…</option>
            <option value="预销售合同">预销售合同</option>
            <option value="标准合同">标准合同</option>
          </select>
          {errors.contractType && <div className="field-error">{errors.contractType}</div>}
        </div>
        <div className="form-field">
          <label className="field-label">项目编码</label>
          <input className="input" value={form.projectCode} onChange={e => set('projectCode', e.target.value)} />
        </div>
        <div className="form-field">
          <label className="field-label">投标编码</label>
          <input className="input" value={form.bidCode} onChange={e => set('bidCode', e.target.value)} />
        </div>
        <div className="form-field full">
          <label className="field-label">客户名称</label>
          <input className="input" value={form.customerName} onChange={e => set('customerName', e.target.value)} />
        </div>
        <div className="form-field">
          <label className="field-label">项目 PD</label>
          <SearchSelect value={form.pdUsername} options={usernames} placeholder="搜索人员…" onChange={v => set('pdUsername', v)} />
        </div>
        <div className="form-field">
          <label className="field-label">项目 TD</label>
          <SearchSelect value={form.tdUsername} options={usernames} placeholder="搜索人员…" onChange={v => set('tdUsername', v)} />
        </div>
        <div className="form-field">
          <label className="field-label">项目 PCM</label>
          <SearchSelect value={form.pcmUsername} options={usernames} placeholder="搜索人员…" onChange={v => set('pcmUsername', v)} />
        </div>
        <div className="form-field full">
          <label className="field-label">项目描述</label>
          <textarea className="input" rows={3} value={form.description} onChange={e => set('description', e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}

function AddMemberModal({ peopleOptions, roles, onSubmit, onClose }) {
  const [selectedUser, setSelectedUser] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  const usernames = useMemo(() => peopleOptions.map(p => p.label), [peopleOptions]);

  const submit = async () => {
    if (!selectedUser) { toast('请选择用户', 'error'); return; }
    if (!selectedRole) { toast('请选择角色', 'error'); return; }
    const userOpt = peopleOptions.find(p => p.label === selectedUser);
    if (!userOpt) { toast('用户不存在', 'error'); return; }
    const ok = await onSubmit(userOpt.userId, Number(selectedRole));
    if (ok !== false) onClose();
  };

  return (
    <Modal title="添加项目成员" icon="users" onClose={onClose} width={440}
      foot={<React.Fragment>
        <Btn onClick={onClose}>取消</Btn>
        <Btn variant="primary" icon="check" onClick={submit}>确认添加</Btn>
      </React.Fragment>}>
      <div className="form-grid">
        <div className="form-field full">
          <label className="field-label">选择用户<span className="req">*</span></label>
          <SearchSelect value={selectedUser} options={usernames} placeholder="搜索人员…" onChange={v => setSelectedUser(v)} />
        </div>
        <div className="form-field full">
          <label className="field-label">选择角色<span className="req">*</span></label>
          <select className="select" value={selectedRole} onChange={e => setSelectedRole(e.target.value)}>
            <option value="">请选择…</option>
            {roles.map(r => <option key={r.id} value={r.id}>{r.roleName}（{r.roleCode}）</option>)}
          </select>
        </div>
      </div>
    </Modal>
  );
}

/* ============ 模型配置（纯 API 驱动，对接 /api/v1/model-configs）============ */

const MODEL_TYPES = ['通用对话', '轻量快速', '向量嵌入'];

function PageModels() {
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const refresh = () => {
    setLoading(true);
    return window.DCServer.listModelConfigs()
      .then(list => setModels(list || []))
      .catch(e => toast('加载模型列表失败：' + e.message, 'error'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { refresh(); }, []);

  const liveSel = sel ? models.find(m => m.id === sel.id) || sel : null;

  const createModel = async form => {
    if (!form.modelCode || !form.modelCode.trim()) { toast('请填写模型编码', 'error'); return false; }
    if (!form.modelName || !form.modelName.trim()) { toast('请填写模型名称', 'error'); return false; }
    const params = {};
    if (form.type) params.type = form.type;
    if (form.ctx) params.ctx = form.ctx;
    if (form.isDefault) params.isDefault = true;
    const body = {
      modelCode: form.modelCode.trim(),
      modelName: form.modelName.trim(),
      provider: (form.provider || '').trim() || null,
      modelId: (form.modelId || '').trim() || null,
      baseUrl: (form.baseUrl || '').trim() || null,
      apiKey: (form.apiKey || '').trim() || null,
      params: Object.keys(params).length ? params : null,
      enabled: form.enabled !== false,
    };
    const res = await window.DCServer.createModelConfig(body);
    if (!res.ok) { toast('创建失败：' + res.error, 'error'); return false; }
    toast(`模型「${form.modelName.trim()}」已接入`);
    setCreating(false);
    await refresh();
  };

  const saveEdit = async form => {
    if (!editing) return false;
    const params = { ...(editing.params || {}) };
    if (form.type !== undefined) params.type = form.type;
    if (form.ctx !== undefined) params.ctx = form.ctx;
    if (form.isDefault !== undefined) params.isDefault = !!form.isDefault;
    const body = {
      modelName: form.modelName?.trim() || undefined,
      provider: form.provider?.trim() || undefined,
      modelId: form.modelId?.trim() || undefined,
      baseUrl: form.baseUrl?.trim() || undefined,
      params,
      enabled: form.enabled,
    };
    if (form.apiKey && form.apiKey.trim()) body.apiKey = form.apiKey.trim();
    const res = await window.DCServer.updateModelConfig(editing.id, body);
    if (!res.ok) { toast('更新失败：' + res.error, 'error'); return false; }
    toast('模型已更新');
    setEditing(null);
    setSel(null);
    await refresh();
  };

  const deleteModel = async m => {
    const res = await window.DCServer.deleteModelConfig(m.id);
    if (!res.ok) { toast('删除失败：' + res.error, 'error'); return; }
    toast('模型已删除');
    setDeleting(null);
    setSel(null);
    await refresh();
  };

  const enabledCount = models.filter(m => m.enabled).length;
  const disabledCount = models.length - enabledCount;
  const defaultModel = models.find(m => m.params && m.params.isDefault);

  return (
    <div className="page">
      <PageHeader eyebrow="配置中心 · 模型" eyebrowIcon="cpu" title="模型配置"
        actions={<Btn variant="primary" icon="plus" sm onClick={() => setCreating(true)}>接入模型</Btn>} />
      <div className="kpi-grid kpi-grid-sm" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <KPI label="接入模型" value={models.length} icon="cpu" />
        <KPI label="已启用" value={enabledCount} icon="checkCircle" />
        <KPI label="默认模型" value={defaultModel ? defaultModel.modelName : '—'} icon="star" />
        <KPI label="已停用" value={disabledCount} tone={disabledCount > 0 ? 'warn' : undefined} icon="alert" />
      </div>
      {loading ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>加载中…</div> : (
      <div className="grid-cards">
        {models.map(m => {
          const p = m.params || {};
          return (
            <div key={m.id} className={'card hoverable lbar ' + (m.enabled ? 'green' : '')} onClick={() => setSel(m)}>
              <div className="card-body">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                    <IconTile name="cube" size={36} color={m.enabled ? 'var(--c-brand)' : 'var(--c-text-muted)'} soft={m.enabled ? 'var(--c-brand-soft)' : 'var(--c-bg-soft)'} />
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 600 }}>{m.modelName}{p.isDefault && <span className="tag solid-brand" style={{ marginLeft: 7 }}>默认</span>}</div>
                      <div className="cell-sub" style={{ fontFamily: 'var(--font-sans)' }}>{m.provider || '—'}{p.type ? ' · ' + p.type : ''}</div>
                    </div>
                  </div>
                  <Status s={m.enabled ? '已启用' : '已停用'} />
                </div>
                <dl className="dl" style={{ marginBottom: 0, fontSize: 12.5 }}>
                  <dt>编码</dt><dd className="mono">{m.modelCode}</dd>
                  <dt>模型 ID</dt><dd className="mono">{m.modelId || '—'}</dd>
                  {p.ctx && <React.Fragment><dt>上下文</dt><dd className="mono">{p.ctx}</dd></React.Fragment>}
                </dl>
              </div>
            </div>
          );
        })}
        {!models.length && <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13, gridColumn: '1 / -1' }}>暂无模型配置</div>}
      </div>
      )}

      {liveSel && <Drawer title={liveSel.modelName} sub={liveSel.modelCode + ' · ' + (liveSel.provider || '—')}
        onClose={() => setSel(null)}
        foot={<React.Fragment>
          <Btn onClick={() => setSel(null)}>关闭</Btn>
          <Btn variant="danger" icon="trash" onClick={() => { setSel(null); setDeleting(liveSel); }}>删除</Btn>
          <Btn variant="primary" icon="edit" onClick={() => { setSel(null); setEditing(liveSel); }}>编辑</Btn>
        </React.Fragment>}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <Status s={liveSel.enabled ? '已启用' : '已停用'} />
          {(liveSel.params || {}).type && <span className="tag">{liveSel.params.type}</span>}
          {(liveSel.params || {}).isDefault && <span className="tag solid-brand">默认模型</span>}
        </div>
        <div className="sec-title">基本信息</div>
        <dl className="dl">
          <dt>模型编码</dt><dd className="mono">{liveSel.modelCode}</dd>
          <dt>模型名称</dt><dd>{liveSel.modelName}</dd>
          <dt>提供方</dt><dd>{liveSel.provider || '—'}</dd>
          {(liveSel.params || {}).ctx && <React.Fragment><dt>上下文窗口</dt><dd>{liveSel.params.ctx}</dd></React.Fragment>}
        </dl>
        <div className="sec-title" style={{ marginTop: 16 }}>接入凭证</div>
        <dl className="dl">
          <dt>接入端点</dt><dd className="mono" style={{ fontSize: 12, wordBreak: 'break-all' }}>{liveSel.baseUrl || '—'}</dd>
          <dt>上游模型 ID</dt><dd className="mono" style={{ fontSize: 12 }}>{liveSel.modelId || '—'}</dd>
          <dt>API Key</dt><dd className="mono" style={{ fontSize: 12 }}>{liveSel.apiKey || '—'}</dd>
        </dl>
      </Drawer>}

      {creating && <ModelFormModal title="接入模型" submitLabel="接入模型"
        onSubmit={createModel} onClose={() => setCreating(false)} />}

      {editing && <ModelFormModal title="编辑模型" submitLabel="保存" model={editing}
        onSubmit={saveEdit} onClose={() => setEditing(null)} />}

      {deleting && (
        <Modal title="确认删除模型" icon="alert" onClose={() => setDeleting(null)} width={420}
          foot={<React.Fragment>
            <Btn onClick={() => setDeleting(null)}>取消</Btn>
            <Btn variant="danger" icon="trash" onClick={() => deleteModel(deleting)}>确认删除</Btn>
          </React.Fragment>}>
          <p className="vs-body" style={{ margin: 0 }}>确定要删除模型「{deleting.modelName}」（{deleting.modelCode}）吗？此操作不可恢复。</p>
        </Modal>
      )}
    </div>
  );
}

function ModelFormModal({ title, submitLabel, model, onSubmit, onClose }) {
  const isEdit = !!model;
  const p = (model && model.params) || {};
  const [form, setForm] = useState(() => ({
    modelCode: model ? model.modelCode : '',
    modelName: model ? model.modelName : '',
    provider: model ? model.provider || '' : '',
    modelId: model ? model.modelId || '' : '',
    baseUrl: model ? model.baseUrl || '' : '',
    apiKey: '',
    type: p.type || '通用对话',
    ctx: p.ctx || '',
    isDefault: !!p.isDefault,
    enabled: model ? model.enabled : true,
  }));
  const [errors, setErrors] = useState({});
  const set = (k, v) => { setForm(s => ({ ...s, [k]: v })); setErrors(e => (e[k] ? { ...e, [k]: undefined } : e)); };

  const submit = async () => {
    const errs = {};
    if (!isEdit && !form.modelCode.trim()) errs.modelCode = '请填写模型编码';
    if (!form.modelName.trim()) errs.modelName = '请填写模型名称';
    if (Object.keys(errs).length) { setErrors(errs); return; }
    const ok = await onSubmit(form);
    if (ok !== false) onClose();
  };

  return (
    <Modal title={title} icon="cpu" onClose={onClose} width={560}
      foot={<React.Fragment>
        <Btn onClick={onClose}>取消</Btn>
        <Btn variant="primary" icon="check" onClick={submit}>{submitLabel}</Btn>
      </React.Fragment>}>
      <div className="form-grid">
        <div className="form-field full">
          <label className="field-label">模型编码{!isEdit && <span className="req">*</span>}</label>
          <input className={'input' + (isEdit ? ' readonly' : '')} value={form.modelCode}
            placeholder="如：claude-sonnet-4（全局唯一，创建后不可修改）"
            readOnly={isEdit} onChange={e => !isEdit && set('modelCode', e.target.value)} />
          {errors.modelCode && <div className="field-error">{errors.modelCode}</div>}
        </div>
        <div className="form-field full">
          <label className="field-label">模型名称<span className="req">*</span></label>
          <input className="input" value={form.modelName} placeholder="如：Claude Sonnet 4" onChange={e => set('modelName', e.target.value)} />
          {errors.modelName && <div className="field-error">{errors.modelName}</div>}
        </div>
        <div className="form-field">
          <label className="field-label">提供方</label>
          <input className="input" value={form.provider} placeholder="如：Anthropic / OpenAI / 自托管" onChange={e => set('provider', e.target.value)} />
        </div>
        <div className="form-field">
          <label className="field-label">类型</label>
          <select className="select" value={form.type} onChange={e => set('type', e.target.value)}>
            {MODEL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="form-field full">
          <label className="field-label">接入端点（Base URL）</label>
          <input className="input" value={form.baseUrl} placeholder="如：https://api.anthropic.com/v1" onChange={e => set('baseUrl', e.target.value)} />
        </div>
        <div className="form-field">
          <label className="field-label">上游模型 ID</label>
          <input className="input" value={form.modelId} placeholder="如：claude-sonnet-4-20250514" onChange={e => set('modelId', e.target.value)} />
        </div>
        <div className="form-field">
          <label className="field-label">上下文窗口</label>
          <input className="input" value={form.ctx} placeholder="如：200K" onChange={e => set('ctx', e.target.value)} />
        </div>
        <div className="form-field full">
          <label className="field-label">API Key</label>
          <input className="input" type="password" value={form.apiKey} placeholder={isEdit ? '留空则不修改' : 'sk-…'} onChange={e => set('apiKey', e.target.value)} />
        </div>
        <div className="form-field">
          <label className="field-label">状态</label>
          <select className="select" value={form.enabled ? '1' : '0'} onChange={e => set('enabled', e.target.value === '1')}>
            <option value="1">已启用</option>
            <option value="0">已停用</option>
          </select>
        </div>
        <div className="form-field" style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 24 }}>
          <input type="checkbox" checked={form.isDefault} onChange={e => set('isDefault', e.target.checked)} id="model-default-chk" />
          <label htmlFor="model-default-chk" className="field-label" style={{ margin: 0 }}>设为默认模型</label>
        </div>
      </div>
    </Modal>
  );
}

window.PageRoles = PageRoles;
window.PagePeople = PagePeople;
window.PageProjectList = PageProjectList;
window.PageModels = PageModels;
