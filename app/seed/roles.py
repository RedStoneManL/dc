"""角色与角色-权限映射种子（《数据中心设计-v5》§2.7.3 / §2.7.4）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.modules import ALL_MODULE_CODES
from app.constants.rbac import FILE_ACTIONS, ROLE_CODE_ADMIN, file_perm, module_perm
from app.models.rbac import Permission, Role, RolePermission
from app.repositories.rbac import RolePermissionRepository, RoleRepository

ROLES = [
    (ROLE_CODE_ADMIN, "管理员", "全局角色：管角色/权限/模型配置、审批项目、维护组织资产"),
    ("TD", "技术交付", "项目内角色"),
    ("PD", "项目总监", "项目内角色"),
    ("PCM", "PCM", "项目内角色"),
    ("TL", "作业负责人", "项目内角色"),
    ("SURVEYOR", "工勘人员", "项目内角色"),
    ("SMART_SURVEY_TL", "DC L1工勘专家", "交付作业-智慧工勘负责人"),
    ("PLAN_DESIGN_TL", "规划设计TL", "交付作业-规划设计负责人"),
    ("DEVICE_INSTALL_TL", "设备安装TL", "交付作业-设备安装负责人"),
    ("SOFTWARE_DEPLOYMENT_TL", "部署调测TL", "交付作业-部署调测负责人"),
]


def _module_all() -> set[str]:
    return {module_perm(c) for c in ALL_MODULE_CODES}


def role_permission_codes(all_codes: set[str]) -> dict[str, set[str]]:
    file_all = {c for c in all_codes if c.startswith("file:")}
    survey_file = {file_perm("ops-survey", a) for a in FILE_ACTIONS}
    design_file = {file_perm("ops-design", a) for a in FILE_ACTIONS}
    install_file = {file_perm("ops-install", a) for a in FILE_ACTIONS}
    deploy_file = {file_perm("ops-deploy", a) for a in FILE_ACTIONS}

    td_base = (
        file_all
        | _module_all()
        | {
            "project:read", "project:list", "project:update",
            "member:list", "member:create", "member:delete",
            "model:read", "model:list",
            "skill:read", "skill:list", "lineage:read",
        }
    )

    mapping: dict[str, set[str]] = {
        ROLE_CODE_ADMIN: set(all_codes),
        "TD": set(td_base),
        "TL": file_all | {"project:read", "project:list", "skill:read", "skill:list"},
        "SURVEYOR": survey_file | {"project:read", "project:list"},
        "SMART_SURVEY_TL": (
            survey_file
            | {module_perm("ops-survey")}
            | {"project:read", "project:list", "skill:read", "skill:list"}
        ),
        "PLAN_DESIGN_TL": (
            design_file
            | {module_perm("ops-design")}
            | {"project:read", "project:list", "skill:read", "skill:list"}
        ),
        "DEVICE_INSTALL_TL": (
            install_file
            | {module_perm("ops-install")}
            | {"project:read", "project:list", "skill:read", "skill:list"}
        ),
        "SOFTWARE_DEPLOYMENT_TL": (
            deploy_file
            | {module_perm("ops-deploy")}
            | {"project:read", "project:list", "skill:read", "skill:list"}
        ),
    }
    mapping["PD"] = set(td_base)
    mapping["PCM"] = set(mapping["TD"]) - {"member:create", "member:delete"} - _module_all()
    return mapping


async def ensure_roles(db: AsyncSession) -> dict[str, Role]:
    repo = RoleRepository(db)
    existing = {r.role_code: r for r in await repo.list_all()}
    for rc, rn, desc in ROLES:
        if rc not in existing:
            existing[rc] = await repo.add(Role(role_code=rc, role_name=rn, description=desc))
    return existing


async def ensure_role_permissions(
    db: AsyncSession, roles: dict[str, Role], perms: dict[str, Permission]
) -> None:
    repo = RolePermissionRepository(db)
    all_codes = set(perms.keys())
    code_to_id = {c: p.id for c, p in perms.items()}
    for rc, codes in role_permission_codes(all_codes).items():
        role = roles.get(rc)
        if not role:
            continue
        current = await repo.get_permission_ids(role.id)
        for c in codes:
            pid = code_to_id.get(c)
            if pid and pid not in current:
                db.add(RolePermission(role_id=role.id, permission_id=pid))
    await db.flush()
