"""权限点种子：file:{module_code}:{action}（19 模块）+ 各资源域权限点。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.modules import ALL_MODULE_CODES, module_name
from app.constants.rbac import FILE_ACTIONS, RESOURCE_ACTIONS, file_perm, module_perm
from app.models.rbac import Permission
from app.repositories.rbac import PermissionRepository


def all_permission_specs() -> list[tuple[str, str, str, str]]:
    """返回 (permission_code, permission_name, resource_domain, action_type)。"""
    specs: list[tuple[str, str, str, str]] = []
    for code in ALL_MODULE_CODES:
        cn = module_name(code) or code
        for action in FILE_ACTIONS:
            specs.append((file_perm(code, action), f"{cn}-{action}", code, action))
    for code in ALL_MODULE_CODES:
        cn = module_name(code) or code
        specs.append((module_perm(code), f"{cn}-访问", "module", code))
    for domain, actions in RESOURCE_ACTIONS.items():
        for action in actions:
            specs.append((f"{domain}:{action}", f"{domain}-{action}", domain, action))
    return specs


async def ensure_permissions(db: AsyncSession) -> dict[str, Permission]:
    repo = PermissionRepository(db)
    existing = {p.permission_code: p for p in await repo.list_all()}
    for code, name, domain, action in all_permission_specs():
        if code not in existing:
            existing[code] = await repo.add(
                Permission(permission_code=code, permission_name=name, resource_domain=domain, action_type=action)
            )
    return existing
