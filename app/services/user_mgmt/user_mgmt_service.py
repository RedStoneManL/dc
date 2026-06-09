"""人员配置服务（配置中心-人员管理 CRUD）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError, ErrorCode
from app.core.security import hash_password
from app.models.auth import User
from app.repositories.project import UserProjectRoleRepository
from app.repositories.user_mgmt import UserMgmtRepository
from app.schemas.user_mgmt import UserCreateReq, UserUpdateReq


def _to_dict(u: User, project_roles: list[dict] | None = None) -> dict:
    return {
        "userId": u.id,
        "username": u.username,
        "email": u.email,
        "status": u.status,
        "lastLoginAt": u.last_login_at.isoformat() if u.last_login_at else None,
        "createdAt": u.created_at.isoformat() if u.created_at else None,
        "updatedAt": u.updated_at.isoformat() if u.updated_at else None,
        "projectRoles": project_roles or [],
    }


async def _build_project_roles(upr_repo: UserProjectRoleRepository, user_id: int) -> list[dict]:
    """复用 list_user_roles 聚合某用户的全部项目角色（逻辑同 AuthService.me）。"""
    rows = await upr_repo.list_user_roles(user_id)
    result: list[dict] = []
    for upr, role, project in rows:
        if upr.project_id is None:
            continue
        result.append({
            "projectId": project.project_id if project else None,
            "projectName": project.project_name if project else None,
            "roleCode": role.role_code,
            "roleName": role.role_name,
        })
    return result


class UserMgmtService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = UserMgmtRepository(db)
        self.upr_repo = UserProjectRoleRepository(db)

    async def list(
        self,
        keyword: str | None,
        status: int | None,
        page: int,
        page_size: int,
    ) -> tuple[list[dict], int]:
        offset = (page - 1) * page_size
        users, total = await self.repo.list_users(keyword, status, offset, page_size)
        items: list[dict] = []
        for u in users:
            roles = await _build_project_roles(self.upr_repo, u.id)
            items.append(_to_dict(u, roles))
        return items, total

    async def get(self, user_id: int) -> dict:
        user = await self.repo.get(user_id)
        if not user:
            raise ApiError(ErrorCode.USER_NOT_FOUND, "用户不存在")
        roles = await _build_project_roles(self.upr_repo, user.id)
        return _to_dict(user, roles)

    async def create(self, body: UserCreateReq) -> dict:
        if await self.repo.get_by_username(body.username):
            raise ApiError(ErrorCode.USERNAME_EXISTS, "用户名已存在")
        user = await self.repo.add(
            User(
                username=body.username,
                password_hash=hash_password(body.password),
                email=body.email,
                status=body.status if body.status is not None else 1,
            )
        )
        return _to_dict(user)

    async def update(self, user_id: int, body: UserUpdateReq) -> dict:
        user = await self.repo.get(user_id)
        if not user:
            raise ApiError(ErrorCode.USER_NOT_FOUND, "用户不存在")
        if body.email is not None:
            user.email = body.email
        if body.status is not None:
            user.status = body.status
        await self.db.flush()
        roles = await _build_project_roles(self.upr_repo, user.id)
        return _to_dict(user, roles)

    async def delete(self, operator: User, user_id: int) -> dict:
        if operator.id == user_id:
            raise ApiError(ErrorCode.CANNOT_DELETE_SELF, "不能删除自身账号")
        user = await self.repo.get(user_id)
        if not user:
            raise ApiError(ErrorCode.USER_NOT_FOUND, "用户不存在")
        await self.repo.delete(user)
        return {"deleted": True}
