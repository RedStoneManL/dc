"""人员配置入参（配置中心-人员管理 CRUD）。"""

from app.schemas.base import CamelModel


class UserCreateReq(CamelModel):
    username: str
    password: str
    email: str | None = None
    status: int | None = 1


class UserUpdateReq(CamelModel):
    email: str | None = None
    status: int | None = None
