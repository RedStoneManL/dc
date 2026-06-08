/* data.jsx — 运行期数据脚手架。
 *
 * 所有业务数据由后端 API 提供，本文件仅保留：
 *   - 运行期目录树缓存（projectDirs / orgAssetDirs / orgAssetContent），
 *     由各页面从后端目录树接口填充。
 *   - 项目标准目录骨架（projectSkeleton）。
 *   - 少量 helper / 枚举（personRole / ROLE_NAMES）。
 * 导出到 window.DC。
 */
(function () {
  const D = (name, children, extra = {}) => ({ name, type: 'dir', children: children || [], ...extra });

  /* §2.2 项目空间标准目录骨架（系统规范，非演示数据）：本地新建项目时构造空骨架；
     项目真实目录树由后端 GET /projects/{id}/tree 返回后覆盖。 */
  function projectSkeleton(id) {
    const d = (name, children, mid, phase) => D(name, children || [],
      Object.assign({}, mid ? { moduleId: mid } : null, phase ? { phase } : null));
    return D(id, [
      d('孪生世界', [
        d('项目孪生', [], 'twin-project', '暂不'),
        d('算力底座孪生', [
          d('输入文件', [d('CAD'), d('售前工勘'), d('机房勘测视频')]),
          d('解析结果', []),
          d('输出结果', []),
        ], 'twin-foundation', '本期'),
      ], null, '本期'),
      d('早期介入', [
        d('合同', [
          d('输入文件', [d('合同文件'), d('BOQ')]),
          d('解析结果', []),
          d('输出结果', []),
        ], 'contract', '本期'),
        d('交付预案', [
          d('输入文件', [d('HLD'), d('服务建议书'), d('维保建议书')]),
          d('解析结果', [d('HLD解析结果'), d('服务建议书解析结果'), d('维保建议书解析结果')]),
          d('输出结果', []),
        ], 'proposal', '本期'),
      ]),
      d('交付方案', [
        d('输入文件', []), d('解析结果', []), d('输出结果', []),
      ], 'delivery-scheme', '暂不'),
      d('项目管理', [
        d('基本信息', [], 'pm-basic', '本期'),
        d('计划', [d('输入文件', []), d('解析结果', []), d('输出结果', [])], 'pm-plan', '本期'),
        d('任务', [d('输入文件', []), d('解析结果', []), d('输出结果', [])], 'pm-task', '本期'),
        d('风险', [d('输入文件', []), d('解析结果', []), d('输出结果', [])], 'pm-risk', '本期'),
        d('假设', [], 'pm-assumption', '本期'),
        d('问题', [d('输入文件', []), d('解析结果', []), d('输出结果', [])], 'pm-issue', '本期'),
        d('变更', [], 'pm-change', '本期'),
      ]),
      d('交付作业', [
        d('智慧工勘', [
          d('输入文件', [d('勘测图片文件夹'), d('视频勘测结果文件夹'), d('勘测照片文件夹'), d('邮件')]),
          d('解析结果', []),
          d('输出结果', []),
        ], 'ops-survey', '本期'),
        d('规划设计', [
          d('输入文件', []),
          d('解析结果', []),
          d('输出结果', [d('建模仿真'), d('系统设计')]),
        ], 'ops-design', '本期'),
        d('设备安装', [d('输入文件', []), d('解析结果', []), d('输出结果', [])], 'ops-install', '本期'),
        d('部署调测', [d('输入文件', []), d('解析结果', []), d('输出结果', [])], 'ops-deploy', '本期'),
      ]),
      d('项目复盘', [d('输入文件', []), d('解析结果', []), d('输出结果', [])], 'retro', '暂不'),
      d('项目文档', [], 'program-docs', '本期'),
    ]);
  }

  // 系统内置角色编码（枚举，非演示数据）
  const ROLE_NAMES = ['TD', 'PD', 'Survey', 'OCC', 'TL', 'PCM'];

  // 预留：后续接入人员角色 API 后替换实现，当前始终返回 null（由 PersonRole 组件 fallback）。
  function personRole() {
    return null;
  }

  window.DC = {
    // —— 运行期目录树缓存：由各页面从后端目录树接口填充 ——
    projectDirs: {},
    orgAssetDirs: { rootPath: '/home/aida_data_center/组织资产', tree: D('组织资产', []) },
    orgAssetContent: {},

    // —— 结构骨架 / helper / 枚举 ——
    projectSkeleton,
    personRole,
    ROLE_NAMES,
  };
})();
