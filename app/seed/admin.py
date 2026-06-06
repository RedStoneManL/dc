"""预置管理员种子（《数据中心设计-v5》§2.7.3）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.rbac import ROLE_CODE_ADMIN
from app.core.config import settings
from app.core.security import hash_password
from app.models.auth import User
from app.models.project import UserProjectRole
from app.models.rbac import Role
from app.repositories.auth import UserRepository
from app.repositories.project import UserProjectRoleRepository


async def ensure_admin(db: AsyncSession, roles: dict[str, Role]) -> None:
    user_repo = UserRepository(db)
    upr_repo = UserProjectRoleRepository(db)

    admin = await user_repo.get_by_username(settings.admin_username)
    if not admin:
        admin = await user_repo.add(
            User(username=settings.admin_username, password_hash=hash_password(settings.admin_password))
        )

    admin_role = roles[ROLE_CODE_ADMIN]
    if not await upr_repo.get_global_assignment(admin.id, admin_role.id):
        db.add(UserProjectRole(user_id=admin.id, project_id=None, role_id=admin_role.id))
