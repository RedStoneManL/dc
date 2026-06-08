"""组织资产服务（《数据中心设计-v5》§4.3.13）。"""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.models.auth import User
from app.models.file.file import File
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
        Uploader = aliased(User, name="uploader")
        Maintainer = aliased(User, name="maintainer")

        q = (
            select(File, Uploader.username.label("uploader_name"), Maintainer.username.label("maintainer_name"))
            .outerjoin(Uploader, File.uploader_id == Uploader.id)
            .outerjoin(Maintainer, File.maintainer_id == Maintainer.id)
            .where(File.project_id.is_(None))
            .order_by(File.updated_at.desc())
        )
        if keyword:
            q = q.where(File.file_logical_name.ilike(f"%{keyword}%"))

        rows = (await self.db.execute(q)).all()
        return [
            {
                "fileId": row.File.id,
                "fileLogicalName": row.File.file_logical_name,
                "ext": row.File.ext,
                "mimeType": row.File.mime_type,
                "sizeBytes": row.File.size_bytes,
                "uploaderName": row.uploader_name,
                "maintainerName": row.maintainer_name,
                "description": row.File.description,
                "createdAt": _iso(row.File.created_at),
                "updatedAt": _iso(row.File.updated_at),
            }
            for row in rows
        ]

    async def update_metadata(self, file_id: int, data: dict) -> dict | None:
        """更新组织资产的元数据（maintainer_id / description）。"""
        file = await self.db.get(File, file_id)
        if file is None or file.project_id is not None:
            return None

        if "maintainer_id" in data:
            file.maintainer_id = data["maintainer_id"]
        if "description" in data:
            file.description = data["description"]

        await self.db.flush()
        await self.db.refresh(file)
        return {
            "fileId": file.id,
            "description": file.description,
            "maintainerId": file.maintainer_id,
        }
