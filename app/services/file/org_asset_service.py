"""组织资产服务（《数据中心设计-v5》§4.3.13）。"""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.core.errors import ApiError, ErrorCode
from app.models.auth import User
from app.models.file.file import File
from app.repositories.auth import UserRepository
from app.repositories.file import FileRepository
from app.services.file.tree_service import TreeService


def _iso(dt):
    return dt.isoformat() if dt else None


class OrgAssetService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.file_repo = FileRepository(db)
        self.user_repo = UserRepository(db)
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

    async def update_by_semantic(
        self,
        asset_name: str,
        maintainer_username: str | None,
        description: str | None,
    ) -> dict:
        """按资产名更新组织资产元数据（CLaw POST /org-assets/update）。"""
        q = select(File).where(
            File.project_id.is_(None),
            File.file_logical_name == asset_name,
        )
        file = (await self.db.execute(q)).scalar_one_or_none()
        if file is None:
            raise ApiError(ErrorCode.FILE_NOT_FOUND, "文件不存在或不属于组织资产")

        if maintainer_username is not None:
            user = await self.user_repo.get_by_username(maintainer_username)
            if not user:
                raise ApiError(ErrorCode.USER_NOT_FOUND, f"用户 '{maintainer_username}' 不存在")
            file.maintainer_id = user.id

        if description is not None:
            file.description = description

        await self.db.flush()
        await self.db.refresh(file)

        maintainer_name = None
        if file.maintainer_id:
            m = await self.db.get(User, file.maintainer_id)
            maintainer_name = m.username if m else None

        return {
            "fileId": file.id,
            "assetName": file.file_logical_name,
            "maintainerUsername": maintainer_name,
            "description": file.description,
            "updatedAt": _iso(file.updated_at),
        }
