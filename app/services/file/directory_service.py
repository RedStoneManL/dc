"""目录新建 / 删除服务（《数据中心设计-v5》§4.3.9）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.constants.modules import PHASE_LATER
from app.core.errors import ApiError, ErrorCode
from app.models.auth import User
from app.models.file import FsNode
from app.repositories.file import FsNodeRepository
from app.repositories.project import ProjectRepository
from app.schemas.file import DirectoryCreateReq
from app.services.audit import AuditService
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

    async def create(self, body: DirectoryCreateReq, user: User | None) -> dict:
        parent = await self.node_repo.get(body.parent_node_id)
        if not parent or parent.node_type != "dir":
            raise ApiError(ErrorCode.BAD_REQUEST, "父目录不存在或非目录")
        if parent.phase == PHASE_LATER:
            raise ApiError(ErrorCode.BAD_REQUEST, "该模块未开放")

        module_code = parent.module_code or "org-assets"
        await self.rbac.enforce(user, f"file:{module_code}:upload", parent.project_id)

        if await self.node_repo.find_child_by_name(parent.id, body.name):
            raise ApiError(ErrorCode.BAD_REQUEST, "同级目录已存在同名目录")

        logical_path = f"{parent.logical_path}/{body.name}"
        node = await self.node_repo.add(
            FsNode(
                project_id=parent.project_id,
                parent_id=parent.id,
                node_type="dir",
                name=body.name,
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

    async def delete(self, node_id: int, user: User | None) -> dict:
        node = await self.node_repo.get(node_id)
        if not node or node.node_type != "dir":
            raise ApiError(ErrorCode.NOT_FOUND, "目录不存在")
        if node.is_system:
            raise ApiError(ErrorCode.FORBIDDEN, "模板目录禁止删除")

        module_code = node.module_code or "org-assets"
        await self.rbac.enforce(user, f"file:{module_code}:delete", node.project_id)

        project_uuid = await self._project_uuid(node.project_id)
        project_id = node.project_id
        await self.tree.delete_node_cascade(node, project_uuid)
        await self.audit.write(
            user_id=(user.id if user else None), action="delete_directory",
            target_type="fs_node", target_id=node_id, project_id=project_id,
        )
        return {"deleted": True}
