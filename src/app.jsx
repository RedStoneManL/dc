/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
import { createRoot } from 'react-dom/client';
const { useState, useEffect, useMemo, useRef } = React;
const { Avatar, AvatarStack, avColor, avColorsForList, Status, IconTile, KPI, Bar, PageHeader, SearchInline, Seg, Pills, Btn, DataTable, Drawer, Card, useFilter, STATUS_MAP, RoleTag, PersonRole, formatFileSize, fileTypeIcon, DirBreadcrumb, DirTreeNode, AssetDirExplorer, FSCommandLog, makeDirMutator, toast, Modal, FormModal, FormField, SearchSelect, SearchMultiSelect, CheckboxGroup, TagsInput, ConfirmModal, maskSecret, Icon, FileTypeIcon, OrgFormatIcon, resolveOrgAssetFormat, resolveFileFormat, FILE_TYPE_STYLES, DCServer, PageAssets, PageOrgAssets, PageSkillOrg, PageSkillProject, PageSkillPersonal, PageSkillFusion, PageBrain, PageDora, PageLineage, PageRoles, PagePeople, PageProjectList, PageModels, PageApproval, PageOps } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* app.jsx — 应用外壳：深色侧栏导航 + 顶栏 + 路由 */

const NAV = [
  { type: 'item', id: 'org-assets', label: '组织资产', icon: 'building' },
  { type: 'item', id: 'assets', label: '项目资产', icon: 'folders' },
  { type: 'group', id: 'project-mgmt', label: '项目管理', icon: 'folders',
    children: [
      { id: 'project-list', label: '项目列表', icon: 'folders' },
      { id: 'approval', label: '项目审批', icon: 'clipboardCheck' },
    ] },
  { type: 'group', id: 'skill', label: 'Skill 中心', icon: 'zap',
    children: [
      { id: 'skill-org', label: '组织 Skill', icon: 'building' },
      { id: 'skill-project', label: '项目 Skill', icon: 'folder' },
      { id: 'skill-personal', label: '个人 Skill', icon: 'user' },
      { id: 'skill-fusion', label: 'Skill 融合', icon: 'merge' },
    ] },
  { type: 'group', id: 'ontology', label: '本体中心', icon: 'network',
    children: [
      { id: 'brain', label: '脑体构建', icon: 'brain' },
      { id: 'dora', label: 'DORA 访谈', icon: 'chat' },
      { id: 'lineage', label: '数据血缘', icon: 'lineage' },
    ] },
  { type: 'group', id: 'config', label: '配置中心', icon: 'settings',
    children: [
      { id: 'roles', label: '角色配置', icon: 'shield' },
      { id: 'people', label: '人员配置', icon: 'users' },
      { id: 'models', label: '模型配置', icon: 'cpu' },
    ] },
  { type: 'item', id: 'ops', label: '运维中心', icon: 'activity' },
];

const CRUMBS = {
  assets: ['项目资产'],
  'org-assets': ['组织资产'],
  'skill-org': ['Skill 中心', '组织 Skill'],
  'skill-project': ['Skill 中心', '项目 Skill'],
  'skill-personal': ['Skill 中心', '个人 Skill'],
  'skill-fusion': ['Skill 中心', 'Skill 融合'],
  brain: ['本体中心', '脑体构建'],
  dora: ['本体中心', 'DORA 访谈'],
  lineage: ['本体中心', '数据血缘'],
  roles: ['配置中心', '角色配置'],
  people: ['配置中心', '人员配置'],
  models: ['配置中心', '模型配置'],
  'project-list': ['项目管理', '项目列表'],
  approval: ['项目管理', '项目审批'],
  ops: ['运维中心'],
};

const PAGES = {
  assets: () => <PageAssets />,
  'org-assets': () => <PageOrgAssets />,
  'skill-org': () => <PageSkillOrg />,
  'skill-project': () => <PageSkillProject />,
  'skill-personal': () => <PageSkillPersonal />,
  'skill-fusion': () => <PageSkillFusion />,
  brain: () => <PageBrain />,
  dora: () => <PageDora />,
  lineage: () => <PageLineage />,
  roles: () => <PageRoles />,
  people: () => <PagePeople />,
  models: () => <PageModels />,
  'project-list': () => <PageProjectList />,
  approval: () => <PageApproval />,
  ops: () => <PageOps />,
};

function Sidebar({ route, go }) {
  // 哪些 group 默认展开：包含当前路由的
  const groupOf = id => NAV.find(n => n.type === 'group' && n.children.some(c => c.id === id));
  const [open, setOpen] = useState(() => {
    const o = {};
    NAV.forEach(n => { if (n.type === 'group') o[n.id] = true; });
    return o;
  });
  const toggle = gid => setOpen(o => ({ ...o, [gid]: !o[gid] }));
  return (
    <aside className="sidebar">
      <div className="sb-brand">
        <div className="sb-logo"><Icon name="database" size={19} /></div>
        <div className="sb-brand-text">
          <div className="t">AIDA 数据中心</div>
          <div className="s">数据管理员控制台</div>
        </div>
      </div>
      <nav className="sb-nav">
        {NAV.map(n => {
          if (n.type === 'item') {
            return (
              <div key={n.id} className="sb-section">
                <div className={'sb-item sb-top-item' + (route === n.id ? ' active' : '')} onClick={() => go(n.id)}>
                  <span className="ic"><Icon name={n.icon} size={18} /></span>
                  <span className="lbl">{n.label}</span>
                </div>
              </div>
            );
          }
          // group
          const isOpen = open[n.id];
          const activeChild = n.children.some(c => c.id === route);
          return (
            <div key={n.id} className="sb-section">
              <div className={'sb-item sb-group-head' + (isOpen ? ' open' : '')} onClick={() => toggle(n.id)}>
                <span className="ic"><Icon name={n.icon} size={18} /></span>
                <span className="lbl">{n.label}</span>
                <Icon name="chevronRight" size={14} className="chev" />
              </div>
              {isOpen && (
                <div className="sb-sub">
                  {n.children.map(c => (
                    <div key={c.id} className={'sb-subitem' + (route === c.id ? ' active' : '')} onClick={() => go(c.id)}>
                      <span className="dot" />
                      {c.label}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

function Topbar({ route, pendingCount, userInfo }) {
  const crumbs = CRUMBS[route] || [];
  const displayName = (userInfo && userInfo.username) || '—';
  const displayRole = userInfo && userInfo.isAdmin ? '管理员' : '用户';
  return (
    <header className="topbar">
      <div className="tb-crumbs">
        <Icon name="database" size={15} style={{ color: 'var(--c-text-faint)' }} />
        <span>数据中心</span>
        {crumbs.map((c, i) => (
          <React.Fragment key={i}>
            <span className="sep"><Icon name="chevronRight" size={13} /></span>
            <span className={i === crumbs.length - 1 ? 'cur' : ''}>{c}</span>
          </React.Fragment>
        ))}
      </div>
      <span className="tb-spacer" />
      <label className="tb-search">
        <Icon name="search" size={15} />
        <input placeholder="全局搜索项目 / Skill / 人员…" />
      </label>
      <button className="tb-icon-btn"><Icon name="bell" size={17} />{pendingCount > 0 && <span className="badge">{pendingCount}</span>}</button>
      <button className="tb-icon-btn"><Icon name="settings" size={17} /></button>
      <button className="tb-user" type="button">
        <span className="tb-user-av">
          <Avatar name={displayName} size={28} maxChars={1} color={avColor(displayName)} />
          <span className="tb-user-dot" title="在线" />
        </span>
        <span className="tb-user-name">{displayName}</span>
        <span className="tb-user-role">{displayRole}</span>
      </button>
    </header>
  );
}

function App() {
  const [route, setRoute] = useState(() => (location.hash || '').replace('#', '') || 'assets');
  const [pendingCount, setPendingCount] = useState(0);
  const [userInfo, setUserInfo] = useState(null);
  const go = id => { setRoute(id); location.hash = id; document.querySelector('.content')?.scrollTo(0, 0); };

  useEffect(() => {
    const h = () => { const r = (location.hash || '').replace('#', '') || 'assets'; setRoute(r); };
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);

  useEffect(() => {
    const fetchPending = () => {
      DCServer.listPendingApprovals(1, 1)
        .then(d => setPendingCount(d.total || 0))
        .catch(() => {});
    };
    const fetchUser = () => {
      const u = DCServer.getCurrentUser();
      if (u) setUserInfo(u);
    };
    const timer = setTimeout(() => { fetchPending(); fetchUser(); }, 800);
    const poll = setInterval(fetchPending, 30000);
    return () => { clearTimeout(timer); clearInterval(poll); };
  }, []);

  const Page = PAGES[route] || PAGES.assets;
  return (
    <div className="app">
      <Sidebar route={route} go={go} />
      <div className="main">
        <Topbar route={route} pendingCount={pendingCount} userInfo={userInfo} />
        <div className="content"><Page /></div>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
