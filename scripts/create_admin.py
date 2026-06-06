"""追加管理员脚本（供 DBA 使用，《数据中心设计-v5》§2.7.3）。

用法：python -m scripts.create_admin <username> <password>
将创建用户并赋予全局 ADMIN 角色（project_id = NULL）。
"""

import asyncio
import sys

from sqlalchemy import select

from app.constants.rbac import ROLE_CODE_ADMIN
from app.core.db import SessionLocal
from app.core.security import hash_password
from app.models import Role, User, UserProjectRole


async def create_admin(username: str, password: str) -> None:
    async with SessionLocal() as db:
        role_res = await db.execute(select(Role).where(Role.role_code == ROLE_CODE_ADMIN))
        admin_role = role_res.scalar_one_or_none()
        if not admin_role:
            raise SystemExit("未找到 ADMIN 角色，请先运行 python -m app.seed")

        user_res = await db.execute(select(User).where(User.username == username))
        user = user_res.scalar_one_or_none()
        if not user:
            user = User(username=username, password_hash=hash_password(password))
            db.add(user)
            await db.flush()
        else:
            print(f"用户 {username} 已存在，仅补充全局 ADMIN 角色。")

        exist = await db.execute(
            select(UserProjectRole).where(
                UserProjectRole.user_id == user.id,
                UserProjectRole.project_id.is_(None),
                UserProjectRole.role_id == admin_role.id,
            )
        )
        if not exist.scalar_one_or_none():
            db.add(UserProjectRole(user_id=user.id, project_id=None, role_id=admin_role.id))
        await db.commit()
    print(f"管理员 {username} 已就绪。")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("用法：python -m scripts.create_admin <username> <password>")
    asyncio.run(create_admin(sys.argv[1], sys.argv[2]))
