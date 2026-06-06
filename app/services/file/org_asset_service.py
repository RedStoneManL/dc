"""组织资产服务（《数据中心设计-v5》§4.3.13）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.file import FileRepository
from app.services.file.tree_service import TreeService


def _iso(dt):
    return dt.isoformat() if dt else None


class OrgAssetService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.file_repo = FileRepository(db)
        self.tree = TreeService(db)

    async def tree_view(self) -> list[dict]:
        await self.tree.ensure_org_assets_root()
        return await self.tree.build_tree(None)

    async def list(self, keyword: str | None) -> list[dict]:
        files = await self.file_repo.list_org_assets(keyword)
        return [
            {
                "fileId": f.id,
                "fileLogicalName": f.file_logical_name,
                "ext": f.ext,
                "sizeBytes": f.size_bytes,
                "updatedAt": _iso(f.updated_at),
            }
            for f in files
        ]
