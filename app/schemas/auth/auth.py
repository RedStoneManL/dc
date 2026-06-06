"""认证模块入参（《数据中心设计-v5》§4.3.1 - §4.3.2）。"""

from app.schemas.base import CamelModel


class RegisterReq(CamelModel):
    username: str
    password: str
    email: str | None = None


class LoginReq(CamelModel):
    username: str
    password: str
