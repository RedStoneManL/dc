"""Skill 包文件 CRUD 服务（《数据中心设计-v5》§4.3.16）。

程序化管理包内文件；不支持 zip 整包、无在线编辑器。
"""

from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import ApiError, ErrorCode
from app.models.skill import Skill
from app.repositories.skill import SkillRepository
from app.schemas.skill import SkillFileWriteReq


def _safe_join(base: Path, rel: str) -> Path:
    target = (base / rel).resolve()
    if base.resolve() not in target.parents and target != base.resolve():
        raise ApiError(ErrorCode.BAD_REQUEST, "非法的包内路径")
    return target


class PackageService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = SkillRepository(db)

    async def _get_skill_pkg(self, skill_pk: int) -> tuple[Skill, Path]:
        s = await self.repo.get(skill_pk)
        if not s or not s.package_path:
            raise ApiError(ErrorCode.NOT_FOUND, "Skill 或包路径不存在")
        return s, Path(s.package_path)

    async def list_files(self, skill_pk: int) -> list[dict]:
        _, base = await self._get_skill_pkg(skill_pk)
        items: list[dict] = []
        if base.exists():
            for p in base.rglob("*"):
                if p.is_file():
                    stat = p.stat()
                    items.append(
                        {
                            "relPath": str(p.relative_to(base)).replace("\\", "/"),
                            "sizeBytes": stat.st_size,
                            "updatedAt": int(stat.st_mtime),
                        }
                    )
        return items

    async def write_file(self, skill_pk: int, body: SkillFileWriteReq) -> dict:
        _, base = await self._get_skill_pkg(skill_pk)
        target = _safe_join(base, body.rel_path)
        target.parent.mkdir(parents=True, exist_ok=True)
        content = body.content or ""
        target.write_text(content, encoding="utf-8")
        return {"relPath": body.rel_path, "sizeBytes": len(content.encode("utf-8"))}

    async def read_file(self, skill_pk: int, rel_path: str) -> dict:
        _, base = await self._get_skill_pkg(skill_pk)
        target = _safe_join(base, rel_path)
        if not target.exists() or not target.is_file():
            raise ApiError(ErrorCode.NOT_FOUND, "包内文件不存在")
        return {"relPath": rel_path, "content": target.read_text(encoding="utf-8")}

    async def delete_file(self, skill_pk: int, rel_path: str) -> dict:
        _, base = await self._get_skill_pkg(skill_pk)
        target = _safe_join(base, rel_path)
        if target.exists() and target.is_file():
            target.unlink()
        return {"deleted": True}
