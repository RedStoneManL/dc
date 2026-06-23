"""项目模块路由。静态路径（/pending-approval, /my, /runtime-context）须在 CRUD 的 /{projectId} 之前注册。"""

from app.api.v1.project.approval import router as approval_router
from app.api.v1.project.member import router as member_router
from app.api.v1.project.my_projects import router as my_projects_router
from app.api.v1.project.router import router as crud_router
from app.api.v1.project.runtime import router as runtime_router
from app.api.v1.project.user_projects import router as user_projects_router

routers = [
    approval_router, my_projects_router, runtime_router,
    user_projects_router, member_router, crud_router,
]

__all__ = ["routers"]
