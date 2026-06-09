"""Skill 包 zip 上传/下载服务。

上传：接收 zip 文件解压到 skill 的 package_path 目录。
下载：将 package_path 目录打成 zip 流式返回。
"""

import io
import zipfile
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.errors import ApiError, ErrorCode
from app.models.skill import Skill
from app.repositories.skill import SkillRepository
from app.storage import storage


class PackageZipService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = SkillRepository(db)

    async def _get_skill_with_pkg(self, skill_pk: int) -> tuple[Skill, Path]:
        s = await self.repo.get(skill_pk)
        if not s:
            raise ApiError(ErrorCode.NOT_FOUND, "Skill 不存在")
        if not s.package_path:
            raise ApiError(ErrorCode.NOT_FOUND, "Skill 包路径未配置")
        return s, Path(s.package_path)

    async def upload_zip(self, skill_pk: int, file_bytes: bytes) -> dict:
        s, pkg = await self._get_skill_with_pkg(skill_pk)

        if len(file_bytes) > settings.max_upload_bytes:
            raise ApiError(ErrorCode.FILE_UPLOAD_FAILED, "zip 文件超过大小上限")

        try:
            zf = zipfile.ZipFile(io.BytesIO(file_bytes))
        except zipfile.BadZipFile as e:
            raise ApiError(ErrorCode.BAD_REQUEST, "无效的 zip 文件") from e

        for name in zf.namelist():
            if name.startswith("/") or ".." in name:
                raise ApiError(ErrorCode.BAD_REQUEST, f"zip 内含非法路径：{name}")

        storage.ensure_dir(pkg)

        file_count = 0
        for info in zf.infolist():
            target = pkg / info.filename
            if info.is_dir():
                storage.ensure_dir(target)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(zf.read(info.filename))
                file_count += 1

        return {
            "skillPk": s.id,
            "packagePath": str(pkg),
            "fileCount": file_count,
        }

    async def download_zip(self, skill_pk: int) -> tuple[str, bytes]:
        s, pkg = await self._get_skill_with_pkg(skill_pk)

        if not pkg.exists():
            raise ApiError(ErrorCode.NOT_FOUND, "Skill 包目录不存在")

        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            for p in pkg.rglob("*"):
                if p.is_file():
                    zf.write(p, arcname=str(p.relative_to(pkg)))
        buf.seek(0)

        filename = f"{s.skill_id}.zip"
        return filename, buf.getvalue()
