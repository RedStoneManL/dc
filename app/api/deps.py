"""认证与鉴权依赖（《数据中心设计-v5》§4.1）。

- 管理类接口（内部）：必须带 JWT，强制 RBAC，无 token 返回 401。
- 数据交换接口（外部）：可选鉴权——带 token 走 RBAC；不带 token（机机）本期放行。
"""

from fastapi import Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.errors import ApiError, ErrorCode
from app.core.security import decode_token
from app.models.auth import User
from app.repositories.auth import UserRepository
from app.services.rbac import RbacService


def _extract_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return None


async def _load_user(db: AsyncSession, token: str) -> User:
    payload = decode_token(token)
    if not payload or "sub" not in payload:
        raise ApiError(ErrorCode.UNAUTHORIZED, "无效或过期的 Token")
    user = await UserRepository(db).get(int(payload["sub"]))
    if not user:
        raise ApiError(ErrorCode.UNAUTHORIZED, "用户不存在")
    if user.status != 1:
        raise ApiError(ErrorCode.ACCOUNT_DISABLED, "账号已禁用")
    return user


async def current_user_required(
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> User:
    """管理类接口：必须携带有效 JWT。"""
    token = _extract_token(authorization)
    if not token:
        raise ApiError(ErrorCode.UNAUTHORIZED, "缺少 Token")
    return await _load_user(db, token)


async def current_user_optional(
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    """数据交换接口：可选鉴权。无 token 返回 None（机机放行）；带 token 但无效返回 401。"""
    token = _extract_token(authorization)
    if not token:
        return None
    return await _load_user(db, token)


def require_permission(code: str):
    """管理类接口（全局判定，无项目维度）的权限依赖工厂。"""

    async def _checker(
        user: User = Depends(current_user_required),
        db: AsyncSession = Depends(get_db),
    ) -> User:
        await RbacService(db).require(user, code, None)
        return user

    return _checker


async def require_admin(
    user: User = Depends(current_user_required),
    db: AsyncSession = Depends(get_db),
) -> User:
    """仅全局管理员可访问；非管理员返回 403。"""
    if not await RbacService(db).is_admin(user.id):
        raise ApiError(ErrorCode.FORBIDDEN, "仅管理员可访问")
    return user
