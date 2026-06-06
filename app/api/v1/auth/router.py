"""认证与用户接口（《数据中心设计-v5》§4.3.1 - §4.3.3）。"""

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import current_user_required, require_permission
from app.core.db import get_db
from app.core.logging import get_logger
from app.core.response import ok
from app.models.auth import User
from app.schemas.auth import LoginReq, RegisterReq
from app.services.auth import AuthService

logger = get_logger(__name__)

router = APIRouter(prefix="/api/v1/users", tags=["认证"])


@router.post("/register")
async def register(body: RegisterReq, db: AsyncSession = Depends(get_db)):
    logger.info("POST /users/register username=%s", body.username)
    return ok(await AuthService(db).register(body), "注册成功")


@router.post("/login")
async def login(body: LoginReq, db: AsyncSession = Depends(get_db)):
    logger.info("POST /users/login username=%s", body.username)
    return ok(await AuthService(db).login(body), "登录成功")


@router.get("/me")
async def me(user: User = Depends(current_user_required), db: AsyncSession = Depends(get_db)):
    return ok(await AuthService(db).me(user))


@router.delete("/{user_id}")
async def delete_user(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_permission("user:delete")),
):
    logger.info("DELETE /users/%s by user=%s", user_id, user.username)
    return ok(await AuthService(db).delete_user(user, user_id), "删除成功")
