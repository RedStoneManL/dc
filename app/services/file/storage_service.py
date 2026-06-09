"""存储统计服务：聚合文件总量 / 文件数 / 目录数 / 按项目拆分 / 组织资产统计。"""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.file.file import File
from app.models.file.fs_node import FsNode
from app.models.project import Project


class StorageService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def stats(self) -> dict:
        file_q = select(
            func.count(File.id).label("file_count"),
            func.coalesce(func.sum(File.size_bytes), 0).label("total_bytes"),
        )
        file_row = (await self.db.execute(file_q)).one()

        dir_q = select(func.count(FsNode.id)).where(FsNode.node_type == "dir")
        dir_count = (await self.db.execute(dir_q)).scalar() or 0

        proj_q = (
            select(
                Project.project_id,
                func.count(File.id).label("files"),
                func.coalesce(func.sum(File.size_bytes), 0).label("bytes"),
            )
            .join(File, File.project_id == Project.id)
            .group_by(Project.project_id)
        )
        proj_rows = (await self.db.execute(proj_q)).all()

        org_q = select(
            func.count(File.id).label("file_count"),
            func.coalesce(func.sum(File.size_bytes), 0).label("total_bytes"),
        ).where(File.project_id.is_(None))
        org_row = (await self.db.execute(org_q)).one()

        return {
            "bytes": int(file_row.total_bytes),
            "files": int(file_row.file_count),
            "dirs": int(dir_count),
            "projects": [
                {"projectId": r.project_id, "files": int(r.files), "bytes": int(r.bytes)}
                for r in proj_rows
            ],
            "org": {
                "bytes": int(org_row.total_bytes),
                "files": int(org_row.file_count),
            },
        }
