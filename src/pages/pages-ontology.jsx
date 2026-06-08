/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
const { PageHeader, Icon } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* pages-ontology.jsx — 本体中心：脑体构建（占位）/ DORA 访谈（占位）/ 数据血缘（占位） */

/* ============ 脑体构建（占位） ============ */
function PageBrain() {
  return (
    <div className="page">
      <PageHeader eyebrow="本体中心 · 脑体构建" eyebrowIcon="brain" title="脑体构建" />
      <div className="card">
        <div className="card-body" style={{ padding: '80px 40px', textAlign: 'center' }}>
          <Icon name="brain" size={48} style={{ color: 'var(--c-text-faint)', marginBottom: 16 }} />
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-text-muted)', marginBottom: 8 }}>脑体构建功能开发中</div>
          <div style={{ fontSize: 13, color: 'var(--c-text-faint)' }}>领域知识本体构建与管理将在后续版本中提供</div>
        </div>
      </div>
    </div>
  );
}

/* ============ DORA 访谈（占位） ============ */
function PageDora() {
  return (
    <div className="page">
      <PageHeader eyebrow="本体中心 · DORA 访谈" eyebrowIcon="chat" title="DORA 访谈" />
      <div className="card">
        <div className="card-body" style={{ padding: '80px 40px', textAlign: 'center' }}>
          <Icon name="mic" size={48} style={{ color: 'var(--c-text-faint)', marginBottom: 16 }} />
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-text-muted)', marginBottom: 8 }}>DORA 访谈功能开发中</div>
          <div style={{ fontSize: 13, color: 'var(--c-text-faint)' }}>以 DORA 四项指标为框架的结构化访谈将在后续版本中提供</div>
        </div>
      </div>
    </div>
  );
}

/* ============ 数据血缘（占位） ============ */
function PageLineage() {
  return (
    <div className="page">
      <PageHeader eyebrow="本体中心 · 数据血缘" eyebrowIcon="lineage" title="数据血缘" />
      <div className="card">
        <div className="card-body" style={{ padding: '80px 40px', textAlign: 'center' }}>
          <Icon name="lineage" size={48} style={{ color: 'var(--c-text-faint)', marginBottom: 16 }} />
          <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--c-text-muted)', marginBottom: 8 }}>数据血缘功能开发中</div>
          <div style={{ fontSize: 13, color: 'var(--c-text-faint)' }}>文件上下游血缘关系查询与可视化将在后续版本中提供</div>
        </div>
      </div>
    </div>
  );
}

window.PageBrain = PageBrain;
window.PageDora = PageDora;
window.PageLineage = PageLineage;
