from app.api.v1.file.directory import router as directory_router
from app.api.v1.file.file import router as file_router
from app.api.v1.file.org_asset import router as org_asset_router
from app.api.v1.file.storage import router as storage_router

routers = [file_router, directory_router, org_asset_router, storage_router]

__all__ = ["routers"]
