"""角色/权限配置入参（《数据中心设计-v5》§4.3.14）。"""

from app.schemas.base import CamelModel


class RoleCreateReq(CamelModel):
    role_code: str
    role_name: str
    description: str | None = None


class RoleUpdateReq(CamelModel):
    role_name: str | None = None
    description: str | None = None


class RolePermissionsReq(CamelModel):
    permission_ids: list[int]


class PermissionCreateReq(CamelModel):
    permission_code: str
    permission_name: str
    resource_domain: str | None = None
    action_type: str | None = None


class PermissionUpdateReq(CamelModel):
    permission_name: str | None = None
    resource_domain: str | None = None
    action_type: str | None = None
