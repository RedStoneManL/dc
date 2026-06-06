# AIDA 数据中心 · 后端（aida-data-center）

数据资产管理服务。严格依据《数据中心设计-v5》实现：认证、项目与审批、RBAC、文件管理（目录树入库 `fs_nodes`）、模型配置、Skill 中心、数据血缘、审计日志。

> 技术栈：Python 3.11+ / FastAPI / SQLAlchemy 2.x (async, asyncpg) / Alembic / Pydantic v2 / passlib(bcrypt) / python-jose

## 目录结构

分层架构（基础设施 → 模型 → 仓储 → 服务 → 路由），各层均按业务域（auth / project / file / rbac / model_config / skill / lineage / audit）拆分：

```text
aida-data-center/
├── app/
│   ├── main.py              # FastAPI 入口：装配 api_router、异常处理
│   ├── core/                # 基础设施层：config / db(session,base,registry) / response / errors / security / pagination
│   ├── models/<域>/         # ORM 拆分；__init__ 统一 re-export 15 张表（§3.2）
│   ├── schemas/<域>/        # 请求/响应 Schema（base + 各域，camelCase）
│   ├── repositories/<域>/   # 数据访问层（BaseRepository 泛型 CRUD）
│   ├── services/<域>/       # 业务逻辑层（XxxService 类）
│   ├── api/
│   │   ├── deps.py          # 认证/鉴权依赖（人机校验、require_permission）
│   │   ├── router.py        # 聚合各域 v1 路由（开闭原则：新增模块加一行）
│   │   └── v1/<域>/         # 各业务路由，子包 __init__ 暴露 routers 列表
│   ├── seed/                # 种子数据：permissions / roles / admin / runner（python -m app.seed）
│   ├── constants/           # 19 模块字典、目录骨架模板、物理路径常量、RBAC 常量
│   └── storage/             # StorageAdapter（本期 LocalStorageAdapter）
├── scripts/create_admin.py  # 追加管理员
├── alembic/                 # 数据库迁移
├── requirements.txt
└── .env.example
```

## 快速开始

```bash
# 1. 创建虚拟环境并安装依赖
python -m venv .venv
.venv\Scripts\activate          # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt

# 2. 配置环境变量
copy .env.example .env          # 修改 DATABASE_URL / JWT_SECRET / BUSINESS_ROOT / SKILL_ROOT

# 3. 初始化数据库（二选一）
alembic upgrade head            # 生产：Alembic 迁移
python -m app.seed              # 开发：建表 + 种子数据（权限点/6角色/映射/admin/组织资产根）

# 4. 启动
uvicorn app.main:app --reload --port 8000
```

启动后访问 `http://localhost:8000/docs` 查看接口文档；`/api/v1/health` 健康检查。

## 关键设计落点

- **项目目录命名**：物理目录用 `project_id`（UUID32）；项目名仅作展示列。
- **目录树入库**：`fs_nodes`（邻接表，目录+文件统一为节点）为权威来源；建项目时本期模块同步 `mkdir`，暂不模块仅建库行；目录树查库不扫盘。
- **可选鉴权**：管理类接口强制 JWT+RBAC；数据交换接口带 token 走 RBAC、不带 token（机机）本期放行（§4.1）。
- **预置管理员**：`admin / admin@123`（首登建议改密）。

## 数据根目录

业务文件、Skill 文件不纳入代码仓库，默认位于 `交付claw/aida-data/` 下（由 `.env` 的 `BUSINESS_ROOT`/`SKILL_ROOT` 指定）。
