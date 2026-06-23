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
from app.services.file.path_resolver import PathResolver
from app.services.file.tree_service import node_physical_path
from app.services.rbac import RbacService
from app.storage import storage


def _iso(dt):
    return dt.isoformat() if dt else None


def normalize_upload_name(name: str | None) -> str | None:
    """还原 multipart 文件名/文本字段的编码。

    multipart 解析可能把非 UTF-8 的原始字节按 Latin-1 解成"伪字符串"
    （如 GBK 字节 → `³¬½Ú`）。此处尝试还原为正确 Unicode：
    - 含 >0xFF 字符 → 已是正确 Unicode，原样返回；
    - 否则取回原始字节，优先按 UTF-8、再按 GBK 解码；都失败则原样返回。
    """
    if not name:
        return name
    try:
        raw = name.encode("latin-1")
    except UnicodeEncodeError:
        return name  # 已含真正的非 Latin-1 字符，说明已正确解码
    for enc in ("utf-8", "gbk"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return name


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

        file_name = normalize_upload_name(upload_file.filename) or "未命名文件"
        logical_name = normalize_upload_name(file_logical_name) or Path(file_name).stem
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

    # ===== CLaw 语义化方法 =====

    async def list_files_by_semantic(
        self,
        project_id: str | None,
        module_code: str | None,
        file_stage: str | None,
        folder_sub_path: str | None,
        file_keyword: str | None,
        pg: Pagination,
        user: User | None,
    ) -> tuple[list[dict], int]:
        """按语义参数查询文件列表（CLaw POST /files/list）。"""
        project_pk: int | None = None
        if project_id:
            proj = await self.project_repo.get_by_uuid(project_id)
            if not proj:
                raise ApiError(ErrorCode.NOT_FOUND, "项目不存在")
            project_pk = proj.id

        if module_code:
            await self.rbac.enforce(user, f"file:{module_code}:list", project_pk)

        files, total = await self.file_repo.list_paged(
            project_pk, module_code, file_stage, file_keyword, pg,
        )

        if folder_sub_path:
            prefix = folder_sub_path.rstrip("/")
            files = [f for f in files if self._match_sub_path(f.logical_path, prefix)]
            total = len(files)

        items = [
            {
                "fileId": f.id,
                "fileDisplayName": f.file_logical_name,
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

    @staticmethod
    def _match_sub_path(logical_path: str, sub_prefix: str) -> bool:
        return f"/{sub_prefix}/" in logical_path or logical_path.endswith(f"/{sub_prefix}")

    async def upload_by_semantic(
        self,
        upload_file: UploadFile,
        project_id: str | None,
        module_code: str,
        file_stage: str | None,
        folder_sub_path: str | None,
        file_display_name: str | None,
        user: User | None,
    ) -> dict:
        """按语义参数上传文件（POST /files/upload）。"""
        folder_sub_path = normalize_upload_name(folder_sub_path)  # multipart 字段编码容错
        resolver = PathResolver(self.db)
        target, project_pk = await resolver.resolve_dir(
            project_id, module_code, file_stage, folder_sub_path,
            auto_create_sub=True,
        )
        return await self.upload(upload_file, target.id, file_display_name, user)

    async def download_by_semantic(
        self,
        project_id: str | None,
        module_code: str,
        file_stage: str | None,
        folder_sub_path: str | None,
        file_name: str,
        user: User | None,
    ) -> File:
        """按语义参数定位并返回文件记录用于下载（CLaw POST /files/download）。"""
        resolver = PathResolver(self.db)
        target, _ = await resolver.resolve_dir(
            project_id, module_code, file_stage, folder_sub_path,
        )
        node = await self.node_repo.find_file_node(target.id, file_name)
        if not node or not node.file_id:
            raise ApiError(ErrorCode.FILE_NOT_FOUND, f"文件 '{file_name}' 不存在")
        return await self.get_for_download(node.file_id, user)

    async def delete_by_semantic(
        self,
        project_id: str | None,
        module_code: str,
        file_stage: str | None,
        folder_sub_path: str | None,
        file_name: str,
        user: User | None,
    ) -> dict:
        """按语义参数定位并删除文件（POST /files/delete）。"""
        resolver = PathResolver(self.db)
        target, _ = await resolver.resolve_dir(
            project_id, module_code, file_stage, folder_sub_path,
        )
        node = await self.node_repo.find_file_node(target.id, file_name)
        if not node or not node.file_id:
            raise ApiError(ErrorCode.FILE_NOT_FOUND, f"文件 '{file_name}' 不存在")
        return await self.delete(node.file_id, user)

    async def rename_by_semantic(
        self,
        project_id: str | None,
        module_code: str,
        file_stage: str | None,
        folder_sub_path: str | None,
        file_name: str,
        new_name: str,
        user: User | None,
    ) -> dict:
        """按语义参数定位并重命名文件（POST /files/rename）。"""
        resolver = PathResolver(self.db)
        folder, project_pk = await resolver.resolve_dir(
            project_id, module_code, file_stage, folder_sub_path,
        )
        node = await self.node_repo.find_file_node(folder.id, file_name)
        if not node or not node.file_id:
            raise ApiError(ErrorCode.FILE_NOT_FOUND, f"文件 '{file_name}' 不存在")
        if await self.node_repo.find_child_by_name(folder.id, new_name):
            raise ApiError(ErrorCode.BAD_REQUEST, "同级已存在同名文件或目录")

        mc = node.module_code or "org-assets"
        await self.rbac.enforce(user, f"file:{mc}:upload", node.project_id)

        f = await self.db.get(File, node.file_id)
        if not f:
            raise ApiError(ErrorCode.FILE_NOT_FOUND, "文件不存在")

        project_uuid = await resolver.resolve_project_uuid(project_pk)
        new_logical_path = f"{folder.logical_path}/{new_name}"
        new_phys = node_physical_path(project_uuid, new_logical_path)
        storage.move(Path(f.storage_path), new_phys)

        f.file_name = new_name
        f.file_logical_name = Path(new_name).stem
        f.ext = Path(new_name).suffix.lstrip(".") or None
        f.logical_path = new_logical_path
        f.storage_path = str(new_phys)
        node.name = new_name
        node.logical_path = new_logical_path
        await self.db.flush()

        await self.audit.write(
            user_id=(user.id if user else None), action="rename_file", target_type="file",
            target_id=f.id, project_id=node.project_id,
            detail={"from": file_name, "to": new_name},
        )
        return {
            "fileId": f.id,
            "fileName": new_name,
            "logicalPath": new_logical_path,
            "moduleCode": f.module_code,
            "fileStage": f.file_stage,
        }
