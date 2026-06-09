"""Skill 包文件夹上传服务。接收多个文件及其相对路径，写入 skill 的 package_path 目录。"""

from pathlib import Path

from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import ApiError, ErrorCode
from app.repositories.skill import SkillRepository
from app.storage import storage


class PackageFolderService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = SkillRepository(db)

    async def upload_folder(
        self, skill_pk: int, files: list[UploadFile], paths: list[str]
    ) -> dict:
        s = await self.repo.get(skill_pk)
        if not s:
            raise ApiError(ErrorCode.NOT_FOUND, "Skill 不存在")
        if not s.package_path:
            raise ApiError(ErrorCode.NOT_FOUND, "Skill 包路径未配置")
        if len(files) != len(paths):
            raise ApiError(ErrorCode.BAD_REQUEST, "files 与 paths 数量不一致")

        pkg = Path(s.package_path)
        pkg_resolved = pkg.resolve()
        storage.ensure_dir(pkg)

        total_bytes = 0
        file_count = 0

        for upload_file, rel_path in zip(files, paths):
            if not rel_path or ".." in rel_path or rel_path.startswith("/"):
                raise ApiError(ErrorCode.BAD_REQUEST, f"非法路径：{rel_path}")

            target = (pkg / rel_path).resolve()
            if pkg_resolved not in target.parents and target != pkg_resolved:
                raise ApiError(ErrorCode.BAD_REQUEST, f"路径越界：{rel_path}")

            data = await upload_file.read()
            total_bytes += len(data)
            if total_bytes > settings.max_upload_bytes:
                raise ApiError(ErrorCode.FILE_UPLOAD_FAILED, "文件总大小超过上限")

            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            file_count += 1

        return {
            "skillPk": s.id,
            "packagePath": str(pkg),
            "fileCount": file_count,
            "totalBytes": total_bytes,
        }
