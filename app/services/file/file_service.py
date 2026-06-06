"""文件管理服务（《数据中心设计-v5》§4.3.10 - §4.3.12）。"""

from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import UploadFile

from app.core.config import settings
from app.constants.modules import PHASE_LATER, module_name
from app.core.errors import ApiError, ErrorCode
from app.core.pagination import Pagination
from app.models.auth import User
from app.models.file import File, FsNode
from app.repositories.file import FileRepository, FsNodeRepository
from app.repositories.project import ProjectRepository
from app.services.audit import AuditService
from app.services.file.tree_service import node_physical_path
from app.services.rbac import RbacService
from app.storage import storage


def _iso(dt):
    return dt.isoformat() if dt else None


class FileService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.file_repo = FileRepository(db)
        self.node_repo = FsNodeRepository(db)
        self.project_repo = ProjectRepository(db)
        self.rbac = RbacService(db)
        self.audit = AuditService(db)

    async def _project_uuid(self, project_pk: int | None) -> str | None:
        if project_pk is None:
            return None
        p = await self.project_repo.get(project_pk)
        return p.project_id if p else None

    async def list_files(
        self,
        project_uuid: str | None,
        module_code: str | None,
        file_stage: str | None,
        keyword: str | None,
        pg: Pagination,
        user: User | None,
    ) -> tuple[list[dict], int]:
        project_pk: int | None = None
        if project_uuid:
            proj = await self.project_repo.get_by_uuid(project_uuid)
            if not proj:
                raise ApiError(ErrorCode.NOT_FOUND, "项目不存在")
            project_pk = proj.id

        if module_code:
            await self.rbac.enforce(user, f"file:{module_code}:list", project_pk)

        files, total = await self.file_repo.list_paged(project_pk, module_code, file_stage, keyword, pg)
        items = [
            {
                "fileId": f.id,
                "fileLogicalName": f.file_logical_name,
                "fileName": f.file_name,
                "logicalPath": f.logical_path,
                "ext": f.ext,
                "sizeBytes": f.size_bytes,
                "version": f.version,
                "source": f.source,
                "uploaderId": f.uploader_id,
                "createdAt": _iso(f.created_at),
            }
            for f in files
        ]
        return items, total

    async def upload(
        self, upload_file: UploadFile, target_node_id: int, file_logical_name: str | None, user: User | None
    ) -> dict:
        target = await self.node_repo.get(target_node_id)
        if not target or target.node_type != "dir":
            raise ApiError(ErrorCode.BAD_REQUEST, "目标目录不存在或非目录")
        if target.phase == PHASE_LATER:
            raise ApiError(ErrorCode.BAD_REQUEST, "该模块未开放")

        module_code = target.module_code or "org-assets"
        await self.rbac.enforce(user, f"file:{module_code}:upload", target.project_id)

        file_name = upload_file.filename or "未命名文件"
        logical_name = file_logical_name or Path(file_name).stem
        ext = Path(file_name).suffix.lstrip(".") or None
        logical_path = f"{target.logical_path}/{file_name}"

        project_uuid = await self._project_uuid(target.project_id)
        phys = node_physical_path(project_uuid, logical_path)
        size, checksum = await storage.save_stream(phys, upload_file.file, settings.max_upload_bytes)

        # 同名覆盖：复用已有文件节点 + files 行
        node = await self.node_repo.find_file_node(target.id, file_name)
        f = await self.db.get(File, node.file_id) if node and node.file_id else None

        if f is None:
            f = await self.file_repo.add(
                File(
                    project_id=target.project_id,
                    module_code=target.module_code,
                    module_name=module_name(target.module_code) if target.module_code else None,
                    file_stage=target.file_stage,
                    file_logical_name=logical_name,
                    file_name=file_name,
                    logical_path=logical_path,
                    storage_path=str(phys),
                    mime_type=upload_file.content_type,
                    ext=ext,
                    size_bytes=size,
                    source="manual",
                    checksum=checksum,
                    uploader_id=(user.id if user else None),
                )
            )
        else:
            f.file_logical_name = logical_name
            f.size_bytes = size
            f.checksum = checksum
            f.mime_type = upload_file.content_type
            f.storage_path = str(phys)

        if node is None:
            node = await self.node_repo.add(
                FsNode(
                    project_id=target.project_id,
                    parent_id=target.id,
                    node_type="file",
                    name=file_name,
                    module_code=target.module_code,
                    file_stage=target.file_stage,
                    phase=target.phase,
                    is_system=False,
                    file_id=f.id,
                    logical_path=logical_path,
                )
            )

        await self.audit.write(
            user_id=(user.id if user else None), action="upload_file", target_type="file",
            target_id=f.id, project_id=target.project_id, detail={"fileName": file_name},
        )
        return {
            "fileId": f.id,
            "nodeId": node.id,
            "fileName": file_name,
            "logicalPath": logical_path,
            "moduleCode": f.module_code,
            "fileStage": f.file_stage,
            "sizeBytes": size,
            "checksum": checksum,
        }

    async def get_for_download(self, file_id: int, user: User | None) -> File:
        f = await self.file_repo.get(file_id)
        if not f:
            raise ApiError(ErrorCode.FILE_NOT_FOUND, "文件不存在")
        module_code = f.module_code or "org-assets"
        await self.rbac.enforce(user, f"file:{module_code}:download", f.project_id)
        if not storage.exists(Path(f.storage_path)):
            raise ApiError(ErrorCode.FILE_NOT_FOUND, "物理文件不存在")
        return f

    async def delete(self, file_id: int, user: User | None) -> dict:
        f = await self.file_repo.get(file_id)
        if not f:
            raise ApiError(ErrorCode.FILE_NOT_FOUND, "文件不存在")
        module_code = f.module_code or "org-assets"
        await self.rbac.enforce(user, f"file:{module_code}:delete", f.project_id)

        storage.delete_file(Path(f.storage_path))
        for n in await self.node_repo.list_by_file_id(f.id):
            await self.db.delete(n)
        await self.db.flush()  # 先将 DELETE fs_nodes 发到库，再删 files（外键顺序）
        project_id = f.project_id
        await self.db.delete(f)
        await self.audit.write(
            user_id=(user.id if user else None), action="delete_file", target_type="file",
            target_id=file_id, project_id=project_id,
        )
        return {"deleted": True}
