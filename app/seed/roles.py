"""角色与角色-权限映射种子（《数据中心设计-v5》§2.7.3 / §2.7.4）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.rbac import FILE_ACTIONS, ROLE_CODE_ADMIN, file_perm
from app.models.rbac import Permission, Role, RolePermission
from app.repositories.rbac import RolePermissionRepository, RoleRepository

ROLES = [
    (ROLE_CODE_ADMIN, "管理员", "全局角色：管角色/权限/模型配置、审批项目、维护组织资产"),
    ("TD", "技术交付", "项目内角色"),
    ("PD", "项目总监", "项目内角色"),
    ("PCM", "PCM", "项目内角色"),
    ("TL", "作业负责人", "项目内角色"),
    ("SURVEYOR", "工勘人员", "项目内角色"),
]


def role_permission_codes(all_codes: set[str]) -> dict[str, set[str]]:
    file_all = {c for c in all_codes if c.startswith("file:")}
    survey = {file_perm("ops-survey", a) for a in FILE_ACTIONS}
    mapping = {
        ROLE_CODE_ADMIN: set(all_codes),
        "TD": file_all
        | {"project:read", "project:list", "project:update", "member:list", "model:read", "model:list",
           "skill:read", "skill:list", "lineage:read"},
        "TL": file_all | {"project:read", "project:list", "skill:read", "skill:list"},
        "SURVEYOR": survey | {"project:read", "project:list"},
    }
    mapping["PD"] = set(mapping["TD"])
    mapping["PCM"] = set(mapping["TD"])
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
        role = roles[rc]
        current = await repo.get_permission_ids(role.id)
        for c in codes:
            pid = code_to_id.get(c)
            if pid and pid not in current:
                db.add(RolePermission(role_id=role.id, permission_id=pid))
    await db.flush()
