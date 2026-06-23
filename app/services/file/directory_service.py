"""目录管理服务（《数据中心设计-v5》§4.3.9）——语义寻址：新建 / 删除 / 重命名。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError, ErrorCode
from app.models.auth import User
from app.models.file import File, FsNode
from app.repositories.file import FsNodeRepository
from app.repositories.project import ProjectRepository
from app.services.audit import AuditService
from app.services.file.path_resolver import PathResolver
from app.services.file.tree_service import TreeService, node_physical_path
from app.services.rbac import RbacService
from app.storage import storage


class DirectoryService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.node_repo = FsNodeRepository(db)
        self.project_repo = ProjectRepository(db)
        self.rbac = RbacService(db)
        self.audit = AuditService(db)
        self.tree = TreeService(db)

    async def _project_uuid(self, project_pk: int | None) -> str | None:
        if project_pk is None:
            return None
        p = await self.project_repo.get(project_pk)
        return p.project_id if p else None

    # ===== 语义寻址方法 =====

    async def create_by_semantic(
        self,
        project_id: str | None,
        module_code: str,
        file_stage: str | None,
        folder_sub_path: str | None,
        directory_name: str,
        user: User | None,
    ) -> dict:
        """按语义参数新建目录（CLaw POST /directories/create）。"""
        resolver = PathResolver(self.db)
        parent, project_pk = await resolver.resolve_dir(
            project_id, module_code, file_stage, folder_sub_path,
        )

        mc = parent.module_code or "org-assets"
        await self.rbac.enforce(user, f"file:{mc}:upload", parent.project_id)

        if await self.node_repo.find_child_by_name(parent.id, directory_name):
            raise ApiError(ErrorCode.BAD_REQUEST, "同级目录已存在同名目录")

        logical_path = f"{parent.logical_path}/{directory_name}"
        node = await self.node_repo.add(
            FsNode(
                project_id=parent.project_id,
                parent_id=parent.id,
                node_type="dir",
                name=directory_name,
                module_code=parent.module_code,
                file_stage=parent.file_stage,
                phase=parent.phase,
                is_system=False,
                logical_path=logical_path,
            )
        )

        project_uuid = await self._project_uuid(parent.project_id)
        storage.ensure_dir(node_physical_path(project_uuid, logical_path))
        await self.audit.write(
            user_id=(user.id if user else None), action="create_directory",
            target_type="fs_node", target_id=node.id, project_id=parent.project_id,
        )
        return {"nodeId": node.id, "logicalPath": logical_path}

    async def delete_by_semantic(
        self,
        project_id: str | None,
        module_code: str,
        file_stage: str | None,
        folder_sub_path: str,
        user: User | None,
    ) -> dict:
        """按语义参数删除目录（POST /directories/delete）。"""
        resolver = PathResolver(self.db)
        target, _ = await resolver.resolve_dir(
            project_id, module_code, file_stage, folder_sub_path,
        )

        if target.node_type != "dir":
            raise ApiError(ErrorCode.NOT_FOUND, "目录不存在")
        if target.is_system:
            raise ApiError(ErrorCode.FORBIDDEN, "模板目录禁止删除")

        mc = target.module_code or "org-assets"
        await self.rbac.enforce(user, f"file:{mc}:delete", target.project_id)

        project_uuid = await self._project_uuid(target.project_id)
        project_pk = target.project_id
        await self.tree.delete_node_cascade(target, project_uuid)
        await self.audit.write(
            user_id=(user.id if user else None), action="delete_directory",
            target_type="fs_node", target_id=target.id, project_id=project_pk,
        )
        return {"deleted": True}

    async def rename_by_semantic(
        self,
        project_id: str | None,
        module_code: str,
        file_stage: str | None,
        folder_sub_path: str,
        new_name: str,
        user: User | None,
    ) -> dict:
        """按语义参数重命名目录（POST /directories/rename）。

        重命名后级联更新所有子孙节点的 logicalPath，以及子孙文件行的
        logicalPath / storagePath；物理目录整体移动。
        """
        resolver = PathResolver(self.db)
        target, project_pk = await resolver.resolve_dir(
            project_id, module_code, file_stage, folder_sub_path,
        )

        if target.node_type != "dir":
            raise ApiError(ErrorCode.NOT_FOUND, "目录不存在")
        if target.is_system:
            raise ApiError(ErrorCode.FORBIDDEN, "模板目录禁止重命名")
        if target.parent_id is None:
            raise ApiError(ErrorCode.FORBIDDEN, "根目录禁止重命名")
        if await self.node_repo.find_child_by_name(target.parent_id, new_name):
            raise ApiError(ErrorCode.BAD_REQUEST, "同级目录已存在同名目录")

        mc = target.module_code or "org-assets"
        await self.rbac.enforce(user, f"file:{mc}:upload", target.project_id)

        old_logical = target.logical_path
        parent_prefix = old_logical.rsplit("/", 1)[0]
        new_logical = f"{parent_prefix}/{new_name}"

        project_uuid = await self._project_uuid(target.project_id)
        storage.move(
            node_physical_path(project_uuid, old_logical),
            node_physical_path(project_uuid, new_logical),
        )

        # 收集子孙，先改根节点，再前缀替换全部子孙的 logicalPath
        descendants = await self.tree.collect_descendants(target)
        target.name = new_name
        target.logical_path = new_logical
        for node in descendants:
            if node.id == target.id:
                continue
            suffix = node.logical_path[len(old_logical):]
            node.logical_path = new_logical + suffix
            if node.node_type == "file" and node.file_id:
                f = await self.db.get(File, node.file_id)
                if f:
                    f.logical_path = node.logical_path
                    f.storage_path = str(node_physical_path(project_uuid, node.logical_path))
        await self.db.flush()

        await self.audit.write(
            user_id=(user.id if user else None), action="rename_directory",
            target_type="fs_node", target_id=target.id, project_id=project_pk,
            detail={"to": new_name},
        )
        return {"nodeId": target.id, "logicalPath": new_logical}
