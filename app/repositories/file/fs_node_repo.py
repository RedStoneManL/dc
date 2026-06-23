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

    async def resolve_stage_dir(
        self,
        project_pk: int | None,
        module_code: str,
        file_stage: str | None,
    ) -> FsNode | None:
        """按 (project, module, stage) 定位唯一的系统阶段目录节点。

        flat 模块 / 组织资产传 file_stage=None，命中模块根节点。
        """
        cond = [
            FsNode.module_code == module_code,
            FsNode.node_type == "dir",
            FsNode.is_system == True,  # noqa: E712
        ]
        if project_pk is None:
            cond.append(FsNode.project_id.is_(None))
        else:
            cond.append(FsNode.project_id == project_pk)

        if file_stage is None:
            cond.append(FsNode.file_stage.is_(None))
        else:
            cond.append(FsNode.file_stage == file_stage)

        res = await self.db.execute(select(FsNode).where(*cond))
        return res.scalar_one_or_none()

    async def find_by_name(self, project_pk: int | None, module_code: str, file_logical_name: str) -> FsNode | None:
        """按资产名定位组织资产文件节点（project_pk=None）。"""
        cond = [
            FsNode.module_code == module_code,
            FsNode.node_type == "file",
            FsNode.name == file_logical_name,
        ]
        if project_pk is None:
            cond.append(FsNode.project_id.is_(None))
        else:
            cond.append(FsNode.project_id == project_pk)
        res = await self.db.execute(select(FsNode).where(*cond))
        return res.scalar_one_or_none()
