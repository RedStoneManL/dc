"""文件元数据表数据访问。"""

from sqlalchemy import func, select

from app.core.pagination import Pagination
from app.models.file import File
from app.repositories.base import BaseRepository


class FileRepository(BaseRepository[File]):
    model = File

    async def list_paged(
        self,
        project_pk: int | None,
        module_code: str | None,
        file_stage: str | None,
        keyword: str | None,
        pg: Pagination,
    ) -> tuple[list[File], int]:
        cond = [File.project_id == project_pk] if project_pk is not None else [File.project_id.is_(None)]
        if module_code:
            cond.append(File.module_code == module_code)
        if file_stage:
            cond.append(File.file_stage == file_stage)
        if keyword:
            cond.append(File.file_logical_name.ilike(f"%{keyword}%"))
        total = (await self.db.execute(select(func.count()).select_from(File).where(*cond))).scalar_one()
        res = await self.db.execute(
            select(File).where(*cond).order_by(File.created_at.desc()).offset(pg.offset).limit(pg.limit)
        )
        return list(res.scalars().all()), total

    async def list_org_assets(self, keyword: str | None) -> list[File]:
        cond = [File.project_id.is_(None)]
        if keyword:
            cond.append(File.file_logical_name.ilike(f"%{keyword}%"))
        res = await self.db.execute(select(File).where(*cond).order_by(File.updated_at.desc()))
        return list(res.scalars().all())
