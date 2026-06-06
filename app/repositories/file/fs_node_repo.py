"""目录/文件节点表数据访问（fs_nodes 邻接表）。"""

from sqlalchemy import select

from app.models.file import FsNode
from app.repositories.base import BaseRepository


class FsNodeRepository(BaseRepository[FsNode]):
    model = FsNode

    async def list_by_project(self, project_pk: int | None) -> list[FsNode]:
        stmt = select(FsNode)
        if project_pk is None:
            stmt = stmt.where(FsNode.project_id.is_(None))
        else:
            stmt = stmt.where(FsNode.project_id == project_pk)
        res = await self.db.execute(stmt)
        return list(res.scalars().all())

    async def find_child_by_name(self, parent_id: int, name: str) -> FsNode | None:
        res = await self.db.execute(
            select(FsNode).where(FsNode.parent_id == parent_id, FsNode.name == name)
        )
        return res.scalar_one_or_none()

    async def find_file_node(self, parent_id: int, name: str) -> FsNode | None:
        res = await self.db.execute(
            select(FsNode).where(
                FsNode.parent_id == parent_id, FsNode.name == name, FsNode.node_type == "file"
            )
        )
        return res.scalar_one_or_none()

    async def list_by_file_id(self, file_id: int) -> list[FsNode]:
        res = await self.db.execute(select(FsNode).where(FsNode.file_id == file_id))
        return list(res.scalars().all())

    async def list_children(self, parent_ids: list[int]) -> list[FsNode]:
        if not parent_ids:
            return []
        res = await self.db.execute(select(FsNode).where(FsNode.parent_id.in_(parent_ids)))
        return list(res.scalars().all())

    async def get_org_assets_root(self) -> FsNode | None:
        res = await self.db.execute(
            select(FsNode).where(
                FsNode.project_id.is_(None),
                FsNode.parent_id.is_(None),
                FsNode.module_code == "org-assets",
            )
        )
        return res.scalar_one_or_none()
