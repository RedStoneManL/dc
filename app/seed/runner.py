"""种子编排：建表 + 权限点 + 角色 + 映射 + 管理员 + 组织资产根。幂等，可重复执行。

运行：python -m app.seed
"""

from app.core.db import SessionLocal, engine
from app.core.db.registry import Base
from app.seed.admin import ensure_admin
from app.seed.permissions import ensure_permissions
from app.seed.roles import ensure_role_permissions, ensure_roles
from app.services.file import TreeService


async def seed() -> None:
    # 开发便利：建表（生产用 Alembic）
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with SessionLocal() as db:
        perms = await ensure_permissions(db)
        roles = await ensure_roles(db)
        await ensure_role_permissions(db, roles, perms)
        await ensure_admin(db, roles)
        await TreeService(db).ensure_org_assets_root()
        await db.commit()
    print("种子数据完成：权限点 / 6 角色 / 角色-权限映射 / 管理员 / 组织资产根。")
