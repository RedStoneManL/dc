from app.api.v1.rbac.permission import router as permission_router
from app.api.v1.rbac.role import router as role_router

routers = [role_router, permission_router]

__all__ = ["routers"]
