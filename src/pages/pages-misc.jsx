/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
const { useState, useEffect, useMemo, useRef } = React;
const { Avatar, AvatarStack, avColor, avColorsForList, Status, IconTile, KPI, Bar, PageHeader, SearchInline, Seg, Pills, Btn, DataTable, Drawer, Card, useFilter, STATUS_MAP, RoleTag, PersonRole, formatFileSize, fileTypeIcon, DirBreadcrumb, DirTreeNode, AssetDirExplorer, FSCommandLog, makeDirMutator, toast, Modal, FormModal, FormField, SearchSelect, SearchMultiSelect, CheckboxGroup, TagsInput, ConfirmModal, maskSecret, Icon, FileTypeIcon, OrgFormatIcon, resolveOrgAssetFormat, resolveFileFormat, FILE_TYPE_STYLES, DCServer } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* pages-misc.jsx — 项目审批 / 运维中心 */

const APPROVAL_STATUS_MAP = {
  PENDING_APPROVAL: '待审批',
  APPROVED: '已通过',
  REJECTED: '已驳回',
  ARCHIVED: '已归档',
};
function approvalStatusText(s) { return APPROVAL_STATUS_MAP[s] || s || '—'; }
function approvalStatusColor(s) {
  if (s === 'APPROVED') return 'green';
  if (s === 'REJECTED') return 'red';
  if (s === 'ARCHIVED') return 'gray';
  return 'brand';
}
function projectDisplayId(p) {
  return p.projectCode || ('PRJ-' + p.id);
}

/* ============ 项目审批 ============ */
function PageApproval() {
  const [tab, setTab] = useState('pending');
  const [pending, setPending] = useState([]);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [history, setHistory] = useState([]);
  const [allProjects, setAllProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmComment, setConfirmComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPending = () =>
    DCServer.listPendingApprovals(1, 200)
      .then(d => { setPending(d.list); setPendingTotal(d.total); })
      .catch(e => toast('加载待审批列表失败：' + e.message, 'error'));

  const loadHistory = () =>
    DCServer.listProjects()
      .then(list => {
        setAllProjects(list || []);
        setHistory((list || []).filter(p => p.status !== 'PENDING_APPROVAL'));
      })
      .catch(e => toast('加载项目列表失败：' + e.message, 'error'));

  const refresh = () => {
    setLoading(true);
    Promise.all([loadPending(), loadHistory()])
      .finally(() => setLoading(false));
  };

  useEffect(() => { refresh(); }, []);

  const list = tab === 'pending' ? pending : history;
  const approvedCount = allProjects.filter(p => p.status === 'APPROVED').length;
  const rejectedCount = allProjects.filter(p => p.status === 'REJECTED').length;

  const openConfirm = (action, project) => {
    setConfirmAction({ action, project });
    setConfirmComment('');
  };

  const doConfirm = async () => {
    if (!confirmAction) return;
    const { action, project } = confirmAction;
    const pid = project.projectId || project.id;
    if (action === 'reject' && !confirmComment.trim()) {
      toast('驳回原因为必填项', 'error');
      return;
    }
    setSubmitting(true);
    try {
      let res;
      if (action === 'approve') res = await DCServer.approveProject(pid, confirmComment.trim() || null);
      else if (action === 'reject') res = await DCServer.rejectProject(pid, confirmComment.trim());
      else if (action === 'resubmit') res = await DCServer.resubmitProject(pid);
      if (!res.ok) {
        const labels = { approve: '通过', reject: '驳回', resubmit: '重新提交' };
        toast((labels[action] || '操作') + '失败：' + res.error, 'error');
        return;
      }
      const msgs = { approve: '审批已通过', reject: '已驳回', resubmit: '已重新提交审批' };
      toast(msgs[action], action === 'approve' ? 'success' : 'info');
      setConfirmAction(null);
      setSel(null);
      refresh();
    } catch (e) {
      toast('操作失败：' + e.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page">
      <PageHeader eyebrow="项目审批" eyebrowIcon="clipboardCheck" title="项目审批"
        actions={<Btn icon="refresh" sm onClick={refresh}>刷新</Btn>} />

      <div className="kpi-grid">
        <KPI label="待审批" value={pendingTotal} tone="warn" delta="需处理" icon="clock" />
        <KPI label="项目总数" value={allProjects.length} icon="folders" />
        <KPI label="已通过" value={approvedCount} icon="checkCircle" />
        <KPI label="已驳回" value={rejectedCount} icon="xCircle" />
      </div>

      <div className="tabs">
        <div className={'tab' + (tab === 'pending' ? ' active' : '')} onClick={() => setTab('pending')}>
          待审批 <span className="muted">({pendingTotal})</span>
        </div>
        <div className={'tab' + (tab === 'history' ? ' active' : '')} onClick={() => setTab('history')}>
          历史记录 <span className="muted">({history.length})</span>
        </div>
      </div>

      {loading && list.length === 0 && <div className="ph" style={{ height: 160 }}>加载中…</div>}
      {!loading && list.length === 0 && <div className="ph" style={{ height: 160 }}>{tab === 'pending' ? '暂无待审批项目' : '暂无历史记录'}</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {list.map(a => {
          const st = a.status || 'PENDING_APPROVAL';
          const statusCn = approvalStatusText(st);
          return (
            <div key={a.projectId || a.id} className={'card hoverable lbar ' + approvalStatusColor(st)} onClick={() => setSel(a)}>
              <div className="card-body" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <IconTile name="folders" size={38}
                  color={st === 'REJECTED' ? 'var(--c-danger)' : st === 'APPROVED' ? 'var(--c-success)' : 'var(--c-brand)'}
                  soft={st === 'REJECTED' ? 'var(--c-danger-soft)' : st === 'APPROVED' ? 'var(--c-success-soft)' : 'var(--c-brand-soft)'} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 3 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{a.projectName || a.name}</span>
                  </div>
                  <div className="meta-inline">
                    <span className="mono">{projectDisplayId(a)}</span>
                    <span className="dotsep">·</span>
                    提交 {a.creatorName || '—'}
                    <span className="dotsep">·</span>
                    <span className="mono">{(a.createdAt || '').slice(0, 10)}</span>
                  </div>
                </div>
                <Status s={statusCn} />
                {st === 'PENDING_APPROVAL' && (
                  <div style={{ display: 'flex', gap: 7 }} onClick={e => e.stopPropagation()}>
                    <Btn sm icon="xCircle" onClick={() => openConfirm('reject', a)}>驳回</Btn>
                    <Btn sm variant="primary" icon="check" onClick={() => openConfirm('approve', a)}>通过</Btn>
                  </div>
                )}
                {st === 'REJECTED' && (
                  <div style={{ display: 'flex', gap: 7 }} onClick={e => e.stopPropagation()}>
                    <Btn sm variant="primary" icon="upload" onClick={() => openConfirm('resubmit', a)}>重新提交</Btn>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {sel && (
        <Drawer
          title={sel.projectName || sel.name}
          sub={projectDisplayId(sel) + ' · ' + approvalStatusText(sel.status)}
          onClose={() => setSel(null)} width={520}
          foot={sel.status === 'PENDING_APPROVAL' ? (
            <React.Fragment>
              <Btn icon="xCircle" onClick={() => openConfirm('reject', sel)}>驳回</Btn>
              <Btn variant="primary" icon="check" onClick={() => openConfirm('approve', sel)}>通过</Btn>
            </React.Fragment>
          ) : sel.status === 'REJECTED' ? (
            <React.Fragment>
              <Btn onClick={() => setSel(null)}>关闭</Btn>
              <Btn variant="primary" icon="upload" onClick={() => openConfirm('resubmit', sel)}>重新提交</Btn>
            </React.Fragment>
          ) : <Btn onClick={() => setSel(null)}>关闭</Btn>}
        >
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <Status s={approvalStatusText(sel.status)} />
          </div>
          {(sel.description) && (
            <div className="callout info" style={{ marginBottom: 18 }}>
              <Icon name="clipboardCheck" size={16} />
              <span>{sel.description}</span>
            </div>
          )}
          <dl className="dl" style={{ marginBottom: 18 }}>
            <dt>项目名称</dt><dd>{sel.projectName || sel.name}</dd>
            <dt>项目编号</dt><dd className="mono">{projectDisplayId(sel)}</dd>
            {sel.bidCode && <React.Fragment><dt>投标编码</dt><dd>{sel.bidCode}</dd></React.Fragment>}
            {sel.customerName && <React.Fragment><dt>客户名称</dt><dd>{sel.customerName}</dd></React.Fragment>}
            <dt>提交人</dt><dd>{sel.creatorName || '—'}</dd>
            <dt>提交时间</dt><dd>{sel.createdAt || '—'}</dd>
            {sel.tdName && <React.Fragment><dt>TD</dt><dd>{sel.tdName}</dd></React.Fragment>}
            {sel.pdName && <React.Fragment><dt>PD</dt><dd>{sel.pdName}</dd></React.Fragment>}
            {sel.pcmName && <React.Fragment><dt>PCM</dt><dd>{sel.pcmName}</dd></React.Fragment>}
          </dl>
        </Drawer>
      )}

      {confirmAction && (
        <ConfirmModal
          title={{ approve: '确认通过', reject: '确认驳回', resubmit: '确认重新提交' }[confirmAction.action]}
          icon={{ approve: 'check', reject: 'xCircle', resubmit: 'upload' }[confirmAction.action]}
          confirmLabel={{ approve: '确认通过', reject: '确认驳回', resubmit: '重新提交' }[confirmAction.action]}
          confirmVariant={{ approve: 'primary', reject: 'danger', resubmit: 'primary' }[confirmAction.action]}
          confirmIcon={{ approve: 'check', reject: 'xCircle', resubmit: 'upload' }[confirmAction.action]}
          loading={submitting}
          onConfirm={doConfirm}
          onClose={() => setConfirmAction(null)}
        >
          <p style={{ marginBottom: 12 }}>
            {{ approve: '确认通过', reject: '确认驳回', resubmit: '确认重新提交' }[confirmAction.action]}
            项目「<b>{confirmAction.project.projectName || confirmAction.project.name}</b>」
            {confirmAction.action === 'resubmit' ? '？该项目将重新进入待审批状态。' : '？'}
          </p>
          {confirmAction.action !== 'resubmit' && (
            <div>
              <label className="field-label">
                {confirmAction.action === 'approve' ? '备注（可选）' : '驳回原因（必填）'}
              </label>
              <textarea
                className="input"
                rows={3}
                value={confirmComment}
                onChange={e => setConfirmComment(e.target.value)}
                placeholder={confirmAction.action === 'approve' ? '可选填写审批意见…' : '请填写驳回原因'}
                style={{ resize: 'vertical', width: '100%' }}
              />
            </div>
          )}
        </ConfirmModal>
      )}
    </div>
  );
}

/* ============ 运维中心 ============ */

const ACTION_LABELS = {
  create_project: '创建项目', approve_project: '审批通过', reject_project: '审批驳回',
  archive_project: '归档项目', resubmit_project: '重新提交',
  upload_file: '上传文件', delete_file: '删除文件',
  create_skill: '创建 Skill', publish_skill: '发布 Skill', fuse_skill: '融合 Skill',
  create_role: '创建角色', update_role: '更新角色', delete_role: '删除角色',
  create_user: '创建用户', update_user: '更新用户',
};

function PageOps() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('');
  const pageSize = 20;

  const refresh = (pg, action) => {
    setLoading(true);
    const params = { page: pg || 1, pageSize };
    if (action) params.action = action;
    DCServer.listAuditLogs(params)
      .then(d => { setLogs(d.list); setTotal(d.total); })
      .catch(e => toast('加载审计日志失败：' + e.message, 'error'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { refresh(1, actionFilter); }, []);

  const doRefresh = () => refresh(page, actionFilter);
  const changePage = dir => {
    const np = page + dir;
    if (np < 1 || np > Math.ceil(total / pageSize)) return;
    setPage(np);
    refresh(np, actionFilter);
  };
  const changeFilter = v => {
    setActionFilter(v);
    setPage(1);
    refresh(1, v);
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCount = logs.filter(l => (l.createdAt || '').startsWith(todayStr)).length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const actionOptions = ['', ...Object.keys(ACTION_LABELS)];

  return (
    <div className="page">
      <PageHeader eyebrow="运维中心" eyebrowIcon="activity" title="运维中心"
        actions={<Btn icon="refresh" sm onClick={doRefresh}>刷新</Btn>} />

      <div className="kpi-grid kpi-grid-compact" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
        <KPI label="操作记录总数" value={total} icon="clipboardCheck" />
        <KPI label="当前页今日操作" value={todayCount} icon="clock" />
        <KPI label="当前页" value={page + ' / ' + totalPages} icon="file" />
      </div>

      <div className="toolbar" style={{ marginBottom: 12 }}>
        <label className="field-label" style={{ margin: 0, marginRight: 8, fontSize: 12.5 }}>操作类型</label>
        <select className="select" style={{ width: 180 }} value={actionFilter} onChange={e => changeFilter(e.target.value)}>
          <option value="">全部</option>
          {actionOptions.filter(Boolean).map(a => <option key={a} value={a}>{ACTION_LABELS[a] || a}</option>)}
        </select>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>加载中…</div>
      ) : (
        <div className="card">
          <DataTable rowKey="id" rows={logs} columns={[
            { key: 'createdAt', label: '时间', width: 170, render: r => <span className="mono muted nowrap" style={{ fontSize: 12 }}>{(r.createdAt || '').replace('T', ' ').slice(0, 19)}</span> },
            { key: 'action', label: '操作', render: r => <span className="tag">{ACTION_LABELS[r.action] || r.action}</span> },
            { key: 'targetType', label: '目标类型', render: r => <span className="muted" style={{ fontSize: 12.5 }}>{r.targetType || '—'}</span> },
            { key: 'targetId', label: '目标 ID', render: r => r.targetId ? <span className="mono" style={{ fontSize: 12 }}>{r.targetId}</span> : <span className="muted">—</span> },
            { key: 'userId', label: '操作人 ID', render: r => r.userId ? <span className="mono" style={{ fontSize: 12 }}>{r.userId}</span> : <span className="muted">—</span> },
            { key: 'detail', label: '详情', render: r => r.detail ? <span className="muted" style={{ fontSize: 12 }}>{JSON.stringify(r.detail)}</span> : <span className="muted">—</span> },
          ]} />
          {logs.length === 0 && <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>暂无审计日志</div>}
          {total > pageSize && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, padding: '12px 0' }}>
              <Btn sm disabled={page <= 1} onClick={() => changePage(-1)}>上一页</Btn>
              <span className="mono muted" style={{ fontSize: 12 }}>{page} / {totalPages}</span>
              <Btn sm disabled={page >= totalPages} onClick={() => changePage(1)}>下一页</Btn>
            </div>
          )}
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <div className="sec-title">系统监控 <span className="muted" style={{ fontSize: 12, fontWeight: 400 }}>（开发中）</span></div>
        <div className="card">
          <div className="card-body" style={{ padding: '50px 40px', textAlign: 'center' }}>
            <Icon name="activity" size={40} style={{ color: 'var(--c-text-faint)', marginBottom: 12 }} />
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--c-text-muted)', marginBottom: 6 }}>系统监控功能开发中</div>
            <div style={{ fontSize: 13, color: 'var(--c-text-faint)' }}>容器实例监控、服务健康状态等功能将在后续版本中提供</div>
          </div>
        </div>
      </div>
    </div>
  );
}

window.PageApproval = PageApproval;
window.PageOps = PageOps;
