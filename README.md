# AIDA 数据中心 · 前端（Vite + React + TypeScript）

由原「单文件 HTML + 浏览器内 Babel」重构而来的标准前端工程，便于后续开发与维护。

## 环境要求

- Node.js 18+（已在 Node 22 验证）
- npm 9+

## 常用命令

```bash
npm install      # 安装依赖
npm run dev      # 启动开发服务器（默认 http://localhost:5173，自动打开浏览器，支持热更新）
npm run build    # 生产构建，产物输出到 dist/
npm run preview  # 本地预览生产构建产物
```

## 目录结构

```
frontend/
├── index.html            # 入口 HTML，引用 /src/main.tsx
├── vite.config.ts        # 构建配置
├── tsconfig.json         # TypeScript 配置（allowJs，兼容现有 .jsx）
└── src/
    ├── main.tsx          # 应用入口：按依赖顺序加载各模块
    ├── global.d.ts       # window 共享符号的类型声明
    ├── styles/           # visual-system.css（设计系统）+ app.css（业务样式）
    ├── icons/            # icons.jsx（SVG 图标）、file-type-icons.jsx（文件类型图标）
    ├── core/             # components.jsx（UI 套件 + DCStore 数据层）、data.jsx（演示/种子数据）
    ├── pages/            # 各业务页面（项目资产 / 组织资产 / Skill / 本体 / 配置 / 杂项）
    └── app.jsx           # 应用外壳：侧栏导航 + 顶栏 + 路由
```

## 关于「window 桥接」（过渡方案）

原代码依赖多个 `<script>` **共享全局作用域**来跨文件引用组件与工具。为在不重写上千处调用的前提下迁移到模块化构建，本工程采用渐进式策略：

- **提供方模块**（`icons` / `file-type-icons` / `components` / `data`）在文件末尾把公共符号挂到 `window`。
- **消费方模块**（`pages` / `app`）在文件顶部加了一段 preamble：
  ```js
  import React from 'react';
  const { useState, useEffect, useMemo, useRef } = React;
  const { Icon, Btn, Modal, DCStore, /* ... */ } = window; // 从 window 读取共享符号
  ```
- `src/main.tsx` 的 import 顺序保证「提供方先于消费方」执行。

> 这是为降低迁移风险的兼容层，**不影响界面行为**。后续可按模块逐步替换为标准的 ESM `import`/`export`，并补充 TypeScript 类型，最终移除 window 桥接。

## 与后端联调

页面通过 `DCServer`（见 `src/pages/pages-assets.jsx`）对接后端 `/api/v1/*` 接口。开发模式下 `vite.config.ts` 已将 `/api` 代理到 `http://localhost:8000`。

## 部署与启动

**首次（安装依赖，只需一次）：**

```bash
python setup.py
# 或双击「安装依赖.bat」
```

**日常（一键启动）：**

```bash
python start.py
# 或双击「一键启动.bat」
```

流程：构建前端 → 产物输出到 `aida-data-center/frontend/` → 启动后端 → 打开 `http://localhost:8000/`。

单独构建前端（需先 setup）：

```bash
python build-frontend.py
```
