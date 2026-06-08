/* === Vite/ESM 兼容桥接（自动注入）：从 window 读取跨文件共享符号 === */
import React from 'react';
const { useState, useEffect } = React;
const { IconTile, PageHeader, Btn, toast, Icon, DCServer } = window;
/* === Vite/ESM 兼容桥接（自动注入·结束）：从 window 读取跨文件共享符号 === */

/* pages-skill-fusion.jsx — Skill 融合：编排画布（对接后端 API） */

const SCOPE_OPTIONS = [
  { value: 'org', label: '组织 Skill 库' },
  { value: 'project', label: '项目 Skill' },
  { value: 'personal', label: '个人 Skill' },
];

function PageSkillFusion() {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    DCServer.listSkills('org')
      .then(list => setSkills(list || []))
      .catch(e => toast('加载 Skill 列表失败：' + e.message, 'error'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="page" style={{ maxWidth: 1400 }}>
      <PageHeader eyebrow="Skill 中心 · 融合" eyebrowIcon="merge" title="Skill 融合" />
      {loading
        ? <div style={{ padding: 40, textAlign: 'center', color: 'var(--c-text-muted)', fontSize: 13 }}>加载中…</div>
        : <FusionComposer skills={skills} />}
    </div>
  );
}

function FusionComposer({ skills }) {
  const [pipeline, setPipeline] = useState([]);
  const [name, setName] = useState('');
  const [scope, setScope] = useState('org');
  const [submitting, setSubmitting] = useState(false);

  const byPk = pk => skills.find(s => s.skillPk === pk);
  const available = skills.filter(s => !pipeline.includes(s.skillPk));

  const save = async () => {
    if (!name.trim()) { toast('请填写融合 Skill 名称', 'error'); return; }
    if (pipeline.length < 2) { toast('融合至少需要 2 个 Skill', 'error'); return; }
    setSubmitting(true);
    try {
      const res = await DCServer.fuseSkill({
        skillId: name.trim(),
        sourceSkillPks: pipeline,
        targetScope: scope,
        approverId: (DCServer.getCurrentUser() || {}).userId || 1,
      });
      if (!res.ok) { toast('融合失败：' + res.error, 'error'); return; }
      toast('融合 Skill「' + name.trim() + '」已创建', 'success');
      setPipeline([]);
      setName('');
    } catch (e) {
      toast('融合失败：' + e.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const add = pk => setPipeline(p => [...p, pk]);
  const remove = pk => setPipeline(p => p.filter(x => x !== pk));
  const move = (pk, dir) => setPipeline(p => {
    const i = p.indexOf(pk), j = i + dir;
    if (j < 0 || j >= p.length) return p;
    const n = [...p]; [n[i], n[j]] = [n[j], n[i]]; return n;
  });

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '270px 1fr 320px', gap: 16, alignItems: 'start' }}>
      {/* 左：可选 Skill */}
      <div className="card" style={{ position: 'sticky', top: 0 }}>
        <div className="card-head"><span className="card-title">可选 Skill</span><span className="muted" style={{ fontSize: 11 }}>{available.length} 个</span></div>
        <div className="card-body" style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 520, overflowY: 'auto' }}>
          {available.length === 0 && <div className="muted" style={{ fontSize: 12, padding: 16, textAlign: 'center' }}>全部已加入编排</div>}
          {available.map(s => (
            <div key={s.skillPk} onClick={() => add(s.skillPk)} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 9px', border: '1px solid var(--c-border)', borderRadius: 'var(--r-md)', cursor: 'pointer', background: 'var(--c-surface)' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--c-brand)'; e.currentTarget.style.background = 'var(--c-brand-soft)'; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--c-border)'; e.currentTarget.style.background = 'var(--c-surface)'; }}>
              <IconTile name="code" size={28} />
              <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 12.5, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</div><div className="cell-sub">{s.module || s.id}</div></div>
              <Icon name="plus" size={15} style={{ color: 'var(--c-brand)' }} />
            </div>
          ))}
        </div>
      </div>

      {/* 中：编排画布 */}
      <div className="card" style={{ background: 'var(--c-bg)', borderStyle: 'solid' }}>
        <div className="card-head" style={{ background: 'var(--c-surface)', borderTopLeftRadius: 'var(--r-lg)', borderTopRightRadius: 'var(--r-lg)' }}>
          <span className="card-title"><Icon name="flow" size={15} style={{ verticalAlign: -3, marginRight: 6 }} />编排画布</span>
          <span className="muted" style={{ fontSize: 11 }}>{pipeline.length} 步 · 串行管道</span>
        </div>
        <div className="card-body" style={{ padding: '24px 28px' }}>
          {pipeline.length === 0 ? (
            <div className="ph" style={{ height: 280, flexDirection: 'column', gap: 8 }}><Icon name="merge" size={28} /><span>从左侧点击 Skill 加入编排</span></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div className="fnode start">输入上下文</div>
              {pipeline.map((pk, i) => {
                const s = byPk(pk); if (!s) return null;
                return (
                  <React.Fragment key={pk}>
                    <FlowArrow />
                    <div className="fstep">
                      <span className="fstep-no mono">{i + 1}</span>
                      <IconTile name="code" size={34} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{s.name}</div>
                        <div className="cell-sub" style={{ fontFamily: 'var(--font-sans)' }}>{s.module || s.id} · {s.ver || '—'}</div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <button className="icon-btn-sm" disabled={i === 0} onClick={() => move(pk, -1)} style={{ opacity: i === 0 ? .3 : 1 }}><Icon name="arrowUp" size={13} /></button>
                        <button className="icon-btn-sm" disabled={i === pipeline.length - 1} onClick={() => move(pk, 1)} style={{ opacity: i === pipeline.length - 1 ? .3 : 1 }}><Icon name="arrowDown" size={13} /></button>
                      </div>
                      <button className="icon-btn-sm" onClick={() => remove(pk)} style={{ color: 'var(--c-danger)' }}><Icon name="x" size={15} /></button>
                    </div>
                  </React.Fragment>
                );
              })}
              <FlowArrow />
              <div className="fnode end">输出 · 复合能力结果</div>
            </div>
          )}
        </div>
      </div>

      {/* 右：融合 Skill 配置 */}
      <div className="card" style={{ position: 'sticky', top: 0 }}>
        <div className="card-head"><span className="card-title">融合 Skill 配置</span></div>
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div><label className="field-label">名称</label><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="输入融合 Skill 名称" /></div>
          <div>
            <label className="field-label">归属</label>
            <select className="select" value={scope} onChange={e => setScope(e.target.value)}>
              {SCOPE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label">数据流</label>
            <div style={{ background: 'var(--c-bg)', border: '1px solid var(--c-border)', borderRadius: 'var(--r-md)', padding: 10, fontSize: 12 }}>
              {pipeline.length ? pipeline.map((pk, i) => {
                const s = byPk(pk);
                return <div key={pk} className="meta-inline" style={{ display: 'flex', marginBottom: i < pipeline.length - 1 ? 5 : 0 }}><span className="mono" style={{ color: 'var(--c-brand-text)', marginRight: 6 }}>{i + 1}.</span>{s ? s.name : pk}</div>;
              }) : <span className="muted">尚未添加步骤</span>}
            </div>
          </div>
          <div className="callout" style={{ fontSize: 12, padding: '10px 12px' }}><Icon name="alert" size={14} /><span>融合 Skill 引用了 {pipeline.length} 个原子 Skill，任一上游版本变更会触发重新校验。</span></div>
        </div>
        <div className="card-foot" style={{ justifyContent: 'stretch', gap: 8 }}>
          <Btn sm variant="primary" icon="merge" style={{ flex: 1, justifyContent: 'center' }} disabled={pipeline.length < 2 || submitting} onClick={save}>
            {submitting ? '提交中…' : '生成融合 Skill'}
          </Btn>
        </div>
      </div>
    </div>
  );
}

function FlowArrow() {
  return <div style={{ width: 2, height: 26, background: 'var(--c-border-strong)', position: 'relative', margin: '2px 0' }}>
    <div style={{ position: 'absolute', bottom: -1, left: '50%', transform: 'translateX(-50%)', width: 0, height: 0, borderLeft: '4px solid transparent', borderRight: '4px solid transparent', borderTop: '5px solid var(--c-border-strong)' }} />
  </div>;
}

window.PageSkillFusion = PageSkillFusion;
