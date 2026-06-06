from app.api.v1.skill.fusion import router as fusion_router
from app.api.v1.skill.package_file import router as package_router
from app.api.v1.skill.package_folder import router as folder_router
from app.api.v1.skill.package_zip import router as zip_router
from app.api.v1.skill.skill import router as skill_router

# fusion 路由含静态路径 /skills/fusion，置于含 /{skillPk} 的 skill 路由之前更稳妥。
routers = [fusion_router, package_router, zip_router, folder_router, skill_router]

__all__ = ["routers"]
