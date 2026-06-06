"""项目模块路由。审批路由含静态路径 /pending-approval，须在 CRUD 的 /{projectId} 之前注册。"""

from app.api.v1.project.approval import router as approval_router
from app.api.v1.project.member import router as member_router
from app.api.v1.project.router import router as crud_router

routers = [approval_router, member_router, crud_router]

__all__ = ["routers"]
