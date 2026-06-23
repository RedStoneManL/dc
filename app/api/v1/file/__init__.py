from app.api.v1.file.directory_manager import router as directory_manager_router
from app.api.v1.file.file_manager import router as file_manager_router
from app.api.v1.file.org_asset import router as org_asset_router
from app.api.v1.file.org_asset_manager import router as org_asset_manager_router
from app.api.v1.file.storage import router as storage_router

routers = [
    file_manager_router, directory_manager_router, org_asset_manager_router,
    org_asset_router, storage_router,
]

__all__ = ["routers"]
