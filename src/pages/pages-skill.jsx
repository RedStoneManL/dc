/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
const { useState, useEffect, useMemo, useRef } = React;
const { Status, KPI, PageHeader, SearchInline, Pills, Btn, DataTable, Drawer, Modal, useFilter, toast, FormModal, Icon, ConfirmModal, DCServer } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* pages-skill.jsx — Skill 中心：组织 / 项目 / 个人
   能力：上传 Skill（右上）+ 行内 查看/下载/发布/编辑/废弃/删除 + 点击行查看详情。
   Skill 修改 = 重新上传文件夹覆盖包内容（后端无 update 接口，符合设计决策）。 */

const SKILL_STATUS_LABEL = { draft: '草稿', published: '已发布', deprecated: '已废弃' };

/* ============ 上传 / 编辑 Skill 弹窗（自带文件夹选择器） ============ */
function SkillUploadModal({ mode, scope, projects = [], skill, onClose, onDone }) {
  const isEdit = mode === 'edit';
  const [skillName, setSkillName] = useState(isEdit ? skill.name : '');
  const [skillId, setSkillId] = useState(isEdit ? skill.id : '');
  const [module, setModule] = useState(isEdit ? (skill.module || '') : '');
  const [projectId, setProjectId] = useState(
    isEdit ? String(skill.project || '') : (scope === 'project' && projects[0] ? String(projects[0].id) : '')
  );
  const [description, setDescription] = useState(isEdit ? (skill.description || '') : '');
  const [files, setFiles] = useState(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  // webkitdirectory 是非标准属性，用 ref 直接挂到 DOM，避免 React 透传告警
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.setAttribute('webkitdirectory', '');
      inputRef.current.setAttribute('directory', '');
    }
  }, []);

  const fileCount = files ? files.length : 0;

  const submit = async () => {
    if (!isEdit) {
      if (!skillName.trim()) { toast('请填写 Skill 名称', 'error'); return; }
      if (!skillId.trim()) { toast('请填写 Skill ID', 'error'); return; }
      if (scope === 'project' && !projectId) { toast('请选择归属项目', 'error'); return; }
    }
    if (!files || files.length === 0) { toast('请选择要上传的 Skill 文件夹', 'error'); return; }
    setBusy(true);
    try {
      let pk = isEdit ? skill.skillPk : null;
      if (!isEdit) {
        const created = await DCServer.createSkill({
          skillId: skillId.trim(),
          skillScope: scope,
          skillName: skillName.trim(),
          bindsModuleCode: module.trim() || null,
          projectId: scope === 'project' ? (Number(projectId) || null) : null,
          description: description.trim() || null,
        });
        if (!created.ok) { toast('创建失败：' + created.error, 'error'); setBusy(false); return; }
        pk = created.skillPk;
      }
      const up = await DCServer.uploadSkillFolder(pk, files);
      if (!up.ok) { toast('文件上传失败：' + up.error, 'error'); setBusy(false); return; }
      toast(isEdit
        ? `Skill「${skill.name}」已更新（${up.fileCount} 个文件）`
        : `Skill「${skillName}」已上传（${up.fileCount} 个文件）`);
      onDone();
    } catch (e) {
      toast('操作失败：' + (e.message || '未知错误'), 'error');
      setBusy(false);
    }
  };

  return (
    <Modal title={isEdit ? `编辑 Skill：${skill.name}` : '上传 Skill'}
      sub={isEdit ? '重新上传文件夹将覆盖原有包内容' : '选择本地 Skill 文件夹上传到中心'}
      icon="zap" onClose={onClose} width={560}
      foot={<React.Fragment>
        <Btn onClick={onClose}>取消</Btn>
        <Btn variant="primary" icon="upload" disabled={busy} onClick={submit}>
          {busy ? '上传中…' : (isEdit ? '保存并上传' : '创建并上传')}
        </Btn>
      </React.Fragment>}>
      <div className="form-grid">
        {!isEdit && <React.Fragment>
          <div className="form-field full">
            <label className="field-label">Skill 名称<span className="req">*</span></label>
            <input className="input" value={skillName} onChange={e => setSkillName(e.target.value)} placeholder="如：机房上架编排器" />
          </div>
          <div className="form-field">
            <label className="field-label">Skill ID<span className="req">*</span></label>
            <input className="input" value={skillId} onChange={e => setSkillId(e.target.value)} placeholder="如：rack-deploy" />
          </div>
          <div className="form-field">
            <label className="field-label">绑定模块</label>
            <input className="input" value={module} onChange={e => setModule(e.target.value)} placeholder="如：zhgk" />
          </div>
          {scope === 'project' && (
            <div className="form-field full">
              <label className="field-label">归属项目<span className="req">*</span></label>
              <select className="select" value={projectId} onChange={e => setProjectId(e.target.value)}>
                <option value="" disabled>请选择…</option>
                {projects.map(p => <option key={p.id} value={String(p.id)}>{p.projectName || p.name || p.id}</option>)}
              </select>
            </div>
          )}
          <div className="form-field full">
            <label className="field-label">描述</label>
            <textarea className="input" rows={2} value={description} onChange={e => setDescription(e.target.value)}
              placeholder="简要说明该 Skill 的功能…" style={{ resize: 'vertical', fontFamily: 'inherit' }} />
          </div>
        </React.Fragment>}
        <div className="form-field full">
          <label className="field-label">Skill 文件夹<span className="req">*</span></label>
          <input ref={inputRef} type="file" multiple style={{ display: 'none' }} onChange={e => setFiles(e.target.files)} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Btn icon="folder" onClick={() => inputRef.current && inputRef.current.click()}>选择文件夹</Btn>
            <span className="muted" style={{ fontSize: 13 }}>{fileCount > 0 ? `已选择 ${fileCount} 个文件` : '未选择'}</span>
          </div>
          <div className="field-hint">将上传所选文件夹内的全部文件（含子目录），作为该 Skill 的包内容。</div>
        </div>
      </div>
    </Modal>
  );
}

/* ============ Skill 操作集合（上传/下载/发布/编辑/废弃/删除/详情） ============ */
function useSkillOps(scope, projects, onChanged) {
  const [detail, setDetail] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [publishing, setPublishing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const download = async s => {
    try { await DCServer.downloadSkillPackage(s.skillPk, s.id); toast(`正在下载「${s.name}」`); }
    catch (e) { toast('下载失败：' + (e.message || '未知错误'), 'error'); }
  };
  const deprecate = async s => {
    const res = await DCServer.deprecateSkill(s.skillPk);
    if (res.ok) { toast(`Skill「${s.name}」已废弃`); onChanged(); }
    else toast('废弃失败：' + res.error, 'error');
  };
  const doDelete = async s => {
    const res = await DCServer.deleteSkill(s.skillPk);
    if (res.ok) { toast(`Skill「${s.name}」已删除`); setDeleting(null); setDetail(null); onChanged(); }
    else toast('删除失败：' + res.error, 'error');
  };
  const doPublish = async v => {
    const res = await DCServer.publishSkill(publishing.skillPk, { version: v.version, changeLog: v.changeLog || null });
    if (res.ok) { toast(`Skill「${publishing.name}」已发布 ${v.version}`); onChanged(); }
    else toast('发布失败：' + res.error, 'error');
  };

  const renderActions = s => (
    <div onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
      <button className="icon-btn-sm" title="查看详情" onClick={() => setDetail(s)}><Icon name="eye" size={14} /></button>
      <button className="icon-btn-sm" title="下载" onClick={() => download(s)}><Icon name="download" size={14} /></button>
      {s.status === 'draft' && <button className="icon-btn-sm" title="发布" onClick={() => setPublishing(s)}><Icon name="checkCircle" size={14} /></button>}
      {s.status !== 'deprecated' && <button className="icon-btn-sm" title="编辑（重新上传）" onClick={() => setEditing(s)}><Icon name="edit" size={14} /></button>}
      {s.status === 'published' && <button className="icon-btn-sm" title="废弃" onClick={() => deprecate(s)}><Icon name="box" size={14} /></button>}
      <button className="icon-btn-sm danger" title="删除" onClick={() => setDeleting(s)}><Icon name="trash" size={14} /></button>
    </div>
  );

  const ops = (
    <React.Fragment>
      {detail && <SkillDrawer s={detail} onClose={() => setDetail(null)} onDownload={() => download(detail)} onDelete={() => setDeleting(detail)} />}
      {uploadOpen && <SkillUploadModal mode="create" scope={scope} projects={projects}
        onClose={() => setUploadOpen(false)} onDone={() => { setUploadOpen(false); onChanged(); }} />}
      {editing && <SkillUploadModal mode="edit" scope={scope} skill={editing}
        onClose={() => setEditing(null)} onDone={() => { setEditing(null); onChanged(); }} />}
      {publishing && <FormModal title={`发布 Skill：${publishing.name}`} sub="发布后记录版本号与变更日志" icon="checkCircle"
        fields={[
          { name: 'version', label: '版本号', required: true, placeholder: '如：1.0.0' },
          { name: 'changeLog', label: '变更说明', type: 'textarea', full: true, placeholder: '本次发布的主要变更…' },
        ]}
        submitLabel="确认发布" onSubmit={doPublish} onClose={() => setPublishing(null)} />}
      {deleting && <ConfirmModal title="删除 Skill" icon="trash"
        message={`确定删除 Skill「${deleting.name}」（${deleting.id}）？关联的包文件将一并删除，此操作不可恢复。`}
        confirmLabel="确认删除" onConfirm={() => doDelete(deleting)} onClose={() => setDeleting(null)} />}
    </React.Fragment>
  );

  return { ops, openUpload: () => setUploadOpen(true), openDetail: setDetail, renderActions };
}

/* ============ 组织 Skill ============ */
function PageSkillOrg() {
  const [skills, setSkills] = useState([]);
  const [accessibleModules, setAccessibleModules] = useState(null); // null = 未加载，[] = 无限制（管理员）
  const [rows, q, setQ] = useFilter(skills, ['name', 'id', 'maintainer', 'module']);

  const refreshList = () => {
    const me = DCServer.getCurrentUser();
    if (!me) { DCServer.listSkills('org').then(setSkills).catch(() => {}); return; }
    if (me.isAdmin) {
      setAccessibleModules([]);
      DCServer.listSkills('org').then(setSkills).catch(() => {});
    } else {
      DCServer.getAccessibleSkills(me.username)
        .then(r => {
          const codes = new Set((r.accessibleModules || []).map(m => m.moduleCode));
          setAccessibleModules([...codes]);
          DCServer.listSkills('org').then(all => {
            setSkills((all || []).filter(s => !s.module || codes.has(s.module)));
          }).catch(() => {});
        })
        .catch(() => {
          setAccessibleModules([]);
          DCServer.listSkills('org').then(setSkills).catch(() => {});
        });
    }
  };

  useEffect(() => { refreshList(); }, []);
  const { ops, openUpload, openDetail, renderActions } = useSkillOps('org', [], refreshList);

  const columns = [
    { key: 'name', label: 'Skill', render: r => (
      <div className="cell-main"><div><div className="cell-title">{r.name}</div><div className="cell-sub">{r.id} · {r.ver || '—'}</div></div></div>
    ) },
    { key: 'module', label: '模块', render: r => r.module ? <span className="tag">{r.module}</span> : <span className="muted">—</span> },
    { key: 'maintainer', label: '负责人', render: r => <span className="muted" style={{ fontSize: 13 }}>{r.maintainer || '—'}</span> },
    { key: 'status', label: '状态', render: r => <Status s={SKILL_STATUS_LABEL[r.status] || r.status} /> },
    { key: 'updated', label: '更新', render: r => <span className="mono muted">{r.updated || '—'}</span> },
    { key: 'acts', label: '操作', render: renderActions },
  ];

  return (
    <div className="page">
      <PageHeader eyebrow="Skill 中心 · 组织" eyebrowIcon="building" title="组织 Skill"
        actions={<Btn variant="primary" icon="upload" sm onClick={openUpload}>上传 Skill</Btn>} />
      <div className="kpi-grid">
        <KPI label="组织 Skill" value={skills.length} icon="zap" />
        <KPI label="已发布" value={skills.filter(s => s.status === 'published').length} icon="checkCircle" />
        <KPI label="草稿" value={skills.filter(s => s.status === 'draft').length} icon="clock" />
      </div>
      <div className="toolbar">
        <SearchInline value={q} onChange={setQ} placeholder="搜索 Skill 名 / ID / 负责人…" width={260} />
      </div>
      <div className="card"><DataTable columns={columns} rows={rows} rowKey="id" onRowClick={openDetail} /></div>
      {ops}
    </div>
  );
}

/* ============ SkillDrawer（详情，版本历史来自后端） ============ */
function SkillDrawer({ s, onClose, onDownload, onDelete }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!s.skillPk) return;
    setLoading(true);
    DCServer.skillDetail(s.skillPk)
      .then(d => setDetail(d))
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [s.skillPk]);

  const versions = (detail && detail.versions) || [];
  const desc = (detail && detail.description) || s.description || '';
  const statusLabel = SKILL_STATUS_LABEL[s.status] || s.status;

  return (
    <Drawer title={s.name} sub={`${s.id} · ${s.ver || '—'} · 负责人：${s.maintainer || '—'}`} onClose={onClose}
      foot={<React.Fragment>
        <Btn onClick={onClose}>关闭</Btn>
        <Btn icon="download" onClick={onDownload}>下载</Btn>
        {s.status !== 'deprecated' && <Btn variant="danger" icon="trash" onClick={onDelete}>删除</Btn>}
      </React.Fragment>}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        {s.module && <span className="tag">{s.module}</span>}
        <Status s={statusLabel} />
        {s.ver && <span className="tag">{s.ver}</span>}
      </div>
      {desc && <p className="vs-body" style={{ marginTop: 0 }}>{desc}</p>}
      <dl className="dl">
        <dt>Skill ID</dt><dd>{s.id}</dd>
        <dt>当前版本</dt><dd>{s.ver || '—'}</dd>
        <dt>状态</dt><dd><Status s={statusLabel} /></dd>
        <dt>最近更新</dt><dd>{s.updated || '—'}</dd>
      </dl>
      <div className="sec-title" style={{ marginTop: 22 }}>版本历史</div>
      {loading && <div className="muted" style={{ fontSize: 12, padding: 8 }}>加载中…</div>}
      {!loading && versions.length === 0 && <div className="muted" style={{ fontSize: 12, padding: 8 }}>暂无发布记录</div>}
      {!loading && versions.map((v, i) => (
        <div key={v.version} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', borderBottom: '1px solid var(--c-divider)' }}>
          <span className="mono" style={{ fontSize: 12, fontWeight: 600, color: i === 0 ? 'var(--c-brand-text)' : 'var(--c-text-2)', width: 60 }}>{v.version}</span>
          {i === 0 ? <span className="tag solid-brand">当前</span> : <span className="tag">历史</span>}
          {v.changeLog && <span className="muted" style={{ fontSize: 12, flex: 1 }}>{v.changeLog}</span>}
          <span className="muted" style={{ fontSize: 12, marginLeft: 'auto' }}>{(v.createdAt || '').slice(0, 10)}</span>
        </div>
      ))}
    </Drawer>
  );
}

/* ============ 项目 Skill ============ */
function PageSkillProject() {
  const [skills, setSkills] = useState([]);
  const [projects, setProjects] = useState([]);
  const [rows, q, setQ] = useFilter(skills, ['name', 'id', 'maintainer', 'project']);
  const refreshList = () => { DCServer.listSkills('project').then(setSkills).catch(() => {}); };

  useEffect(() => {
    refreshList();
    DCServer.listProjects().then(setProjects).catch(() => {});
  }, []);

  const { ops, openUpload, openDetail, renderActions } = useSkillOps('project', projects, refreshList);

  const pname = id => {
    const p = projects.find(p => String(p.id) === String(id));
    return p ? (p.projectName || p.name || id) : id;
  };

  const columns = [
    { key: 'name', label: 'Skill', render: r => (
      <div className="cell-main"><div><div className="cell-title">{r.name}</div><div className="cell-sub">{r.id} · {r.ver || '—'}</div></div></div>
    ) },
    { key: 'project', label: '归属项目', render: r => <span className="tag">{pname(r.project)}</span> },
    { key: 'maintainer', label: '负责人', render: r => <span className="muted" style={{ fontSize: 13 }}>{r.maintainer || '—'}</span> },
    { key: 'status', label: '状态', render: r => <Status s={SKILL_STATUS_LABEL[r.status] || r.status} /> },
    { key: 'updated', label: '更新', render: r => <span className="mono muted">{r.updated || '—'}</span> },
    { key: 'acts', label: '操作', render: renderActions },
  ];

  return (
    <div className="page">
      <PageHeader eyebrow="Skill 中心 · 项目" eyebrowIcon="folder" title="项目 Skill"
        actions={<Btn variant="primary" icon="upload" sm onClick={openUpload}>上传 Skill</Btn>} />
      <div className="toolbar">
        <SearchInline value={q} onChange={setQ} placeholder="搜索 Skill 名 / ID / 项目…" width={280} />
      </div>
      <div className="card"><DataTable columns={columns} rows={rows} rowKey="id" onRowClick={openDetail} /></div>
      {ops}
    </div>
  );
}

/* ============ 个人 Skill ============ */
function PageSkillPersonal() {
  const [skills, setSkills] = useState([]);
  const [rows, q, setQ] = useFilter(skills, ['name', 'id', 'maintainer']);
  const refreshList = () => { DCServer.listSkills('personal').then(setSkills).catch(() => {}); };
  useEffect(() => { refreshList(); }, []);
  const { ops, openUpload, openDetail, renderActions } = useSkillOps('personal', [], refreshList);

  const columns = [
    { key: 'name', label: 'Skill', render: r => (
      <div className="cell-main"><div><div className="cell-title">{r.name}</div><div className="cell-sub">{r.id} · {r.ver || '—'}</div></div></div>
    ) },
    { key: 'status', label: '状态', render: r => <Status s={SKILL_STATUS_LABEL[r.status] || r.status} /> },
    { key: 'updated', label: '更新', render: r => <span className="mono muted">{r.updated || '—'}</span> },
    { key: 'acts', label: '操作', render: renderActions },
  ];

  return (
    <div className="page">
      <PageHeader eyebrow="Skill 中心 · 个人" eyebrowIcon="user" title="个人 Skill"
        actions={<Btn variant="primary" icon="upload" sm onClick={openUpload}>上传 Skill</Btn>} />
      <div className="toolbar">
        <SearchInline value={q} onChange={setQ} placeholder="搜索 Skill 名 / ID…" width={260} />
      </div>
      <div className="card"><DataTable columns={columns} rows={rows} rowKey="id" onRowClick={openDetail} /></div>
      {ops}
    </div>
  );
}

window.PageSkillOrg = PageSkillOrg;
window.PageSkillProject = PageSkillProject;
window.PageSkillPersonal = PageSkillPersonal;
