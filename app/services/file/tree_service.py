"""目录树骨架生成、渲染与级联删除（《数据中心设计-v5》§2.3.1 / §3.2.9 / §4.3.9）。

- 建项目：按 PROJECT_SKELETON 写 fs_nodes 骨架（is_system=true）；本期模块同步 mkdir，暂不模块仅建库行。
- 渲染：查 fs_nodes 按 parent_id 拼树，不扫盘。
- 删除：用户目录级联删 fs_nodes 子树 + files 行 + 物理文件/目录。
"""

from pathlib import Path

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.constants import project_paths
from app.constants.modules import PHASE_CURRENT, PROJECT_SKELETON, STAGES
from app.models.file import File, FsNode
from app.models.project import Project
from app.repositories.file import FsNodeRepository
from app.storage import storage

ORG_ASSETS_DISPLAY = "组织资产"


def node_physical_path(project_uuid: str | None, logical_path: str) -> Path:
    """由逻辑路径（中文导航路径）映射到物理磁盘路径。

    - 组织资产：逻辑 "组织资产/..." -> {BUSINESS_ROOT}/org-assets/...
    - 项目内：逻辑 "孪生世界/..." -> {BUSINESS_ROOT}/projects/{uuid}/孪生世界/...（内层中文名与物理一致）
    """
    parts = [p for p in logical_path.split("/") if p]
    if project_uuid is None:
        rest = parts[1:] if parts and parts[0] == ORG_ASSETS_DISPLAY else parts
        return project_paths.org_assets_root().joinpath(*rest)
    return project_paths.project_root(project_uuid).joinpath(*parts)


def _serialize(node: FsNode, children: list, file_meta: dict | None = None) -> dict:
    d: dict = {
        "nodeId": node.id,
        "name": node.name,
        "logicalPath": node.logical_path,
        "type": node.node_type,
        "moduleCode": node.module_code,
        "fileStage": node.file_stage,
        "phase": node.phase,
        "isSystem": node.is_system,
        "fileId": node.file_id,
        "children": children,
    }
    if file_meta and node.file_id and node.file_id in file_meta:
        meta = file_meta[node.file_id]
        d["sizeBytes"] = meta.get("sizeBytes")
        d["modified"] = meta.get("modified")
    return d


class TreeService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = FsNodeRepository(db)

    # ===== 组织资产根 =====
    async def ensure_org_assets_root(self) -> FsNode:
        """创建组织资产根节点（project_id=NULL），幂等。"""
        node = await self.repo.get_org_assets_root()
        if node:
            return node
        node = FsNode(
            project_id=None,
            parent_id=None,
            node_type="dir",
            name=ORG_ASSETS_DISPLAY,
            module_code="org-assets",
            file_stage=None,
            phase=PHASE_CURRENT,
            is_system=True,
            logical_path=ORG_ASSETS_DISPLAY,
        )
        await self.repo.add(node)
        storage.ensure_dir(project_paths.org_assets_root())
        return node

    # ===== 建项目骨架 =====
    async def _add_node(
        self,
        *,
        project_pk: int,
        parent_id: int | None,
        name: str,
        module_code: str | None,
        file_stage: str | None,
        phase: str,
        logical_path: str,
    ) -> FsNode:
        return await self.repo.add(
            FsNode(
                project_id=project_pk,
                parent_id=parent_id,
                node_type="dir",
                name=name,
                module_code=module_code,
                file_stage=file_stage,
                phase=phase,
                is_system=True,
                logical_path=logical_path,
            )
        )

    async def create_project_skeleton(self, project: Project) -> None:
        """按模板生成项目目录骨架；本期模块同步 mkdir。"""
        uuid = project.project_id
        for entry in PROJECT_SKELETON:
            kind = entry.get("kind", "module")
            if kind == "domain":
                domain_lp = entry["name"]
                domain_node = await self._add_node(
                    project_pk=project.id,
                    parent_id=None,
                    name=entry["name"],
                    module_code=None,
                    file_stage=None,
                    phase=PHASE_CURRENT,
                    logical_path=domain_lp,
                )
                storage.ensure_dir(node_physical_path(uuid, domain_lp))
                for mod in entry.get("children", []):
                    await self._create_module_subtree(
                        project, parent_id=domain_node.id, parent_lp=domain_lp, mod=mod
                    )
            else:
                await self._create_module_subtree(project, parent_id=None, parent_lp="", mod=entry)

    async def _create_module_subtree(
        self, project: Project, *, parent_id: int | None, parent_lp: str, mod: dict
    ) -> None:
        uuid = project.project_id
        name = mod["name"]
        phase = mod.get("phase", PHASE_CURRENT)
        flat = mod.get("flat", False)
        module_code = mod["module_code"]
        mod_lp = f"{parent_lp}/{name}" if parent_lp else name
        is_current = phase == PHASE_CURRENT

        module_node = await self._add_node(
            project_pk=project.id,
            parent_id=parent_id,
            name=name,
            module_code=module_code,
            file_stage=None,
            phase=phase,
            logical_path=mod_lp,
        )

        if is_current:
            storage.ensure_dir(node_physical_path(uuid, mod_lp))

        if not flat:
            sub_dirs: dict[str, list[str]] = mod.get("sub_dirs", {})
            for stage in STAGES:
                stage_lp = f"{mod_lp}/{stage}"
                stage_node = await self._add_node(
                    project_pk=project.id,
                    parent_id=module_node.id,
                    name=stage,
                    module_code=module_code,
                    file_stage=stage,
                    phase=phase,
                    logical_path=stage_lp,
                )
                if is_current:
                    storage.ensure_dir(node_physical_path(uuid, stage_lp))

                for sub_name in sub_dirs.get(stage, []):
                    sub_lp = f"{stage_lp}/{sub_name}"
                    await self._add_node(
                        project_pk=project.id,
                        parent_id=stage_node.id,
                        name=sub_name,
                        module_code=module_code,
                        file_stage=stage,
                        phase=phase,
                        logical_path=sub_lp,
                    )
                    if is_current:
                        storage.ensure_dir(node_physical_path(uuid, sub_lp))

    # ===== 渲染 =====
    async def build_tree(self, project_pk: int | None) -> list[dict]:
        """按 parent_id 拼树（查库，不扫盘）。project_pk=None 渲染组织资产树。"""
        nodes = await self.repo.list_by_project(project_pk)

        file_ids = [n.file_id for n in nodes if n.file_id]
        file_meta: dict[int, dict] = {}
        if file_ids:
            rows = (await self.db.execute(
                select(File.id, File.size_bytes, File.updated_at).where(File.id.in_(file_ids))
            )).all()
            for r in rows:
                file_meta[r.id] = {
                    "sizeBytes": r.size_bytes,
                    "modified": r.updated_at.isoformat() if r.updated_at else None,
                }

        by_parent: dict[int | None, list[FsNode]] = {}
        for n in nodes:
            by_parent.setdefault(n.parent_id, []).append(n)

        def sort_key(n: FsNode):
            return (0 if n.node_type == "dir" else 1, n.name)

        def build(parent_id: int | None) -> list[dict]:
            out = []
            for n in sorted(by_parent.get(parent_id, []), key=sort_key):
                out.append(_serialize(n, build(n.id), file_meta))
            return out

        return build(None)

    # ===== 级联删除 =====
    async def collect_descendants(self, root: FsNode) -> list[FsNode]:
        """BFS 收集 root 及其所有后代节点。"""
        result = [root]
        frontier = [root.id]
        while frontier:
            children = await self.repo.list_children(frontier)
            result.extend(children)
            frontier = [c.id for c in children]
        return result

    async def delete_project_tree(self, project: Project) -> None:
        """删除项目的全部 fs_nodes + 关联 files 行 + 物理目录。"""
        nodes = await self.repo.list_by_project(project.id)
        file_ids = [n.file_id for n in nodes if n.file_id]

        for n in nodes:
            await self.db.delete(n)
        await self.db.flush()

        if file_ids:
            for fid in file_ids:
                f = await self.db.get(File, fid)
                if f:
                    storage.delete_file(Path(f.storage_path))
                    await self.db.delete(f)

        phys_root = project_paths.project_root(project.project_id)
        storage.remove_tree(phys_root)

    async def delete_node_cascade(self, node: FsNode, project_uuid: str | None) -> None:
        """级联删除：先删 fs_nodes 子树，再删 files 行与物理文件，最后删物理目录。"""
        descendants = await self.collect_descendants(node)
        file_nodes = [n for n in descendants if n.node_type == "file" and n.file_id]

        # 1) 先删所有 fs_nodes（含根节点），解除对 files 的外键引用
        await self.db.delete(node)  # parent_id ON DELETE CASCADE 自动删后代
        await self.db.flush()

        # 2) 再删 files 行与物理文件
        for fn in file_nodes:
            f = await self.db.get(File, fn.file_id)
            if f:
                storage.delete_file(Path(f.storage_path))
                await self.db.delete(f)

        # 3) 删物理目录
        phys = node_physical_path(project_uuid, node.logical_path)
        if node.node_type == "dir":
            storage.remove_tree(phys)
        else:
            storage.delete_file(phys)
