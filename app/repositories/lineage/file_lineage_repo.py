"""文件血缘表数据访问。"""

from sqlalchemy import select

from app.models.file import File
from app.models.lineage import FileLineage
from app.repositories.base import BaseRepository


class FileLineageRepository(BaseRepository[FileLineage]):
    model = FileLineage

    async def list_downstream(self, upstream_ids: set[int]) -> list[FileLineage]:
        res = await self.db.execute(select(FileLineage).where(FileLineage.upstream_id.in_(upstream_ids)))
        return list(res.scalars().all())

    async def list_upstream(self, downstream_ids: set[int]) -> list[FileLineage]:
        res = await self.db.execute(select(FileLineage).where(FileLineage.downstream_id.in_(downstream_ids)))
        return list(res.scalars().all())

    async def list_files(self, file_ids: set[int]) -> list[File]:
        res = await self.db.execute(select(File).where(File.id.in_(file_ids)))
        return list(res.scalars().all())
