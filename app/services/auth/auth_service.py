"""认证与用户服务（《数据中心设计-v5》§4.3.1 - §4.3.3）。"""

from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError, ErrorCode
from app.core.security import create_access_token, hash_password, verify_password
from app.models.auth import User
from app.repositories.auth import UserRepository
from app.repositories.project import UserProjectRoleRepository
from app.schemas.auth import LoginReq, RegisterReq
from app.services.rbac import RbacService


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.user_repo = UserRepository(db)
        self.upr_repo = UserProjectRoleRepository(db)
        self.rbac = RbacService(db)

    async def register(self, body: RegisterReq) -> dict:
        if await self.user_repo.get_by_username(body.username):
            raise ApiError(ErrorCode.USERNAME_EXISTS, "用户名已存在，请登录")
        user = await self.user_repo.add(
            User(username=body.username, password_hash=hash_password(body.password), email=body.email)
        )
        return {"userId": user.id, "username": user.username}

    async def login(self, body: LoginReq) -> dict:
        user = await self.user_repo.get_by_username(body.username)
        if not user or not verify_password(body.password, user.password_hash):
            raise ApiError(ErrorCode.BAD_CREDENTIALS, "账号或密码错误")
        if user.status != 1:
            raise ApiError(ErrorCode.ACCOUNT_DISABLED, "账号已禁用")
        user.last_login_at = datetime.now(timezone.utc)
        await self.db.flush()
        token, expires_in = create_access_token(user.id, user.username)
        return {"token": token, "expiresIn": expires_in, "userId": user.id}

    async def login_with_context(self, body: LoginReq) -> dict:
        """外部服务登录：返回 accessToken + 用户完整授权上下文（globalRoles, permissions）。"""
        user = await self.user_repo.get_by_username(body.username)
        if not user or not verify_password(body.password, user.password_hash):
            raise ApiError(ErrorCode.BAD_CREDENTIALS, "invalid username or password")
        if user.status != 1:
            raise ApiError(ErrorCode.ACCOUNT_DISABLED, "user disabled")
        user.last_login_at = datetime.now(timezone.utc)
        await self.db.flush()
        token, _ = create_access_token(user.id, user.username)

        rows = await self.upr_repo.list_user_roles(user.id)
        global_roles: list[dict] = []
        role_ids: set[int] = set()
        for upr, role, project in rows:
            role_ids.add(role.id)
            if upr.project_id is None:
                global_roles.append({"roleCode": role.role_code, "roleName": role.role_name})

        permissions: list[str] = []
        if role_ids:
            codes = await self.rbac.role_perm_repo.get_permission_codes(role_ids)
            permissions = sorted(codes)

        return {
            "accessToken": token,
            "tokenType": "Bearer",
            "user": {
                "userId": str(user.id),
                "username": user.username,
                "displayName": user.username,
                "email": user.email,
                "status": user.status,
                "globalRoles": global_roles,
                "permissions": permissions,
            },
        }

    async def delete_user(self, operator: User, user_id: int) -> dict:
        if operator.id == user_id:
            raise ApiError(ErrorCode.CANNOT_DELETE_SELF, "不能删除自身账号")
        user = await self.user_repo.get(user_id)
        if not user:
            raise ApiError(ErrorCode.USER_NOT_FOUND, "用户不存在")
        await self.user_repo.delete(user)
        return {"deleted": True}

    async def me(self, user: User) -> dict:
        rows = await self.upr_repo.list_user_roles(user.id)
        global_roles: list[dict] = []
        project_roles: list[dict] = []
        role_ids: set[int] = set()
        for upr, role, project in rows:
            role_ids.add(role.id)
            if upr.project_id is None:
                global_roles.append({"roleCode": role.role_code, "roleName": role.role_name})
            else:
                project_roles.append(
                    {
                        "projectId": project.project_id if project else None,
                        "roleCode": role.role_code,
                        "roleName": role.role_name,
                    }
                )

        permissions: list[str] = []
        if role_ids:
            codes = await self.rbac.role_perm_repo.get_permission_codes(role_ids)
            permissions = sorted(codes)

        return {
            "userId": user.id,
            "username": user.username,
            "email": user.email,
            "isAdmin": await self.rbac.is_admin(user.id),
            "globalRoles": global_roles,
            "projectRoles": project_roles,
            "permissions": permissions,
        }
