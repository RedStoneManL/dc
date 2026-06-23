"""Skill 中心服务（《数据中心设计-v5》§4.3.16）。

本期落地组织级；项目级/个人级 scope 接口可用但暂不产数据。
"""

from __future__ import annotations

from pathlib import Path

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.constants import skill_paths
from app.core.errors import ApiError, ErrorCode
from app.core.pagination import Pagination
from app.models.auth import User
from app.models.skill import Skill, SkillVersion
from app.repositories.skill import SkillRepository, SkillVersionRepository
from app.schemas.skill import SkillCreateReq, SkillPublishReq
from app.services.audit import AuditService
from app.storage import storage


def _skill_package_path(scope: str, module_code: str | None, skill_id: str) -> Path:
    sub = module_code or "_base"
    return skill_paths.skill_scope_root(scope) / sub / skill_id


def _skill_dict(s: Skill) -> dict:
    return {
        "skillPk": s.id,
        "skillId": s.skill_id,
        "skillScope": s.skill_scope,
        "skillName": s.skill_name,
        "bindsModuleCode": s.binds_module_code,
        "projectId": s.project_id,
        "ownerId": s.owner_id,
        "extendsSkillId": s.extends_skill_id,
        "currentVersion": s.current_version,
        "status": s.status,
        "packagePath": s.package_path,
    }


class SkillService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = SkillRepository(db)
        self.version_repo = SkillVersionRepository(db)
        self.audit = AuditService(db)

    async def get_or_404(self, skill_pk: int) -> Skill:
        s = await self.repo.get(skill_pk)
        if not s:
            raise ApiError(ErrorCode.NOT_FOUND, "Skill 不存在")
        return s

    async def list(
        self,
        scope: str | None,
        project_id: int | None,
        module_code: str | None,
        status: str | None,
        pg: Pagination,
    ) -> tuple[list[dict], int]:
        skills, total = await self.repo.list_paged(scope, project_id, module_code, status, pg)
        owner_ids = [s.owner_id for s in skills if s.owner_id]
        owner_map: dict[int, str] = {}
        if owner_ids:
            rows = (await self.db.execute(
                select(User.id, User.username).where(User.id.in_(owner_ids))
            )).all()
            owner_map = {r.id: r.username for r in rows}

        items = [
            {
                "skillPk": s.id,
                "skillId": s.skill_id,
                "skillScope": s.skill_scope,
                "skillName": s.skill_name,
                "bindsModuleCode": s.binds_module_code,
                "currentVersion": s.current_version,
                "status": s.status,
                "extendsSkillId": s.extends_skill_id,
                "ownerName": owner_map.get(s.owner_id, "") if s.owner_id else "",
                "description": (s.manifest or {}).get("description", ""),
                "updatedAt": s.updated_at.isoformat() if s.updated_at else None,
            }
            for s in skills
        ]
        return items, total

    async def detail(self, skill_pk: int) -> dict:
        s = await self.get_or_404(skill_pk)
        owner_name = ""
        if s.owner_id:
            row = (await self.db.execute(select(User.username).where(User.id == s.owner_id))).scalar()
            owner_name = row or ""
        versions = [
            {
                "version": v.version,
                "changeLog": v.change_log,
                "publishedBy": v.published_by,
                "createdAt": v.created_at.isoformat() if v.created_at else None,
            }
            for v in await self.version_repo.list_by_skill(skill_pk)
        ]
        data = _skill_dict(s)
        data["description"] = (s.manifest or {}).get("description", "")
        data["ownerName"] = owner_name
        data["updatedAt"] = s.updated_at.isoformat() if s.updated_at else None
        data["versions"] = versions
        return data

    async def create(self, body: SkillCreateReq, operator_id: int) -> dict:
        pkg = _skill_package_path(body.skill_scope, body.binds_module_code, body.skill_id)
        manifest: dict = {}
        if body.description:
            manifest["description"] = body.description
        s = Skill(
            skill_id=body.skill_id,
            skill_scope=body.skill_scope,
            skill_name=body.skill_name,
            binds_module_code=body.binds_module_code,
            project_id=body.project_id,
            owner_id=body.owner_id or operator_id,
            extends_skill_id=body.extends_skill_id,
            status="draft",
            package_path=str(pkg),
            manifest=manifest or None,
        )
        self.db.add(s)
        try:
            await self.db.flush()
        except IntegrityError as e:
            raise ApiError(ErrorCode.SKILL_SLOT_CONFLICT, "Skill 槽位冲突（skill_id+scope 已存在）") from e
        storage.ensure_dir(pkg)
        await self.audit.write(user_id=operator_id, action="create_skill", target_type="skill", target_id=s.id)
        return _skill_dict(s)

    async def publish(self, skill_pk: int, body: SkillPublishReq, operator_id: int) -> dict:
        s = await self.get_or_404(skill_pk)
        if s.status == "deprecated":
            raise ApiError(ErrorCode.SKILL_STATUS_INVALID, "已废弃的 Skill 不可发布")
        s.status = "published"
        s.current_version = body.version
        self.db.add(
            SkillVersion(
                skill_pk=s.id, version=body.version, change_log=body.change_log,
                package_path=s.package_path, published_by=operator_id,
            )
        )
        await self.db.flush()
        await self.audit.write(
            user_id=operator_id, action="publish_skill", target_type="skill", target_id=s.id,
            detail={"version": body.version},
        )
        return {"status": s.status, "currentVersion": s.current_version}

    async def deprecate(self, skill_pk: int) -> dict:
        s = await self.get_or_404(skill_pk)
        if s.status != "published":
            raise ApiError(ErrorCode.SKILL_STATUS_INVALID, "仅已发布的 Skill 可废弃")
        s.status = "deprecated"
        await self.db.flush()
        return {"status": s.status}

    async def delete(self, skill_pk: int) -> dict:
        s = await self.get_or_404(skill_pk)
        if s.package_path:
            storage.remove_tree(Path(s.package_path))
        await self.version_repo.delete_by_skill(skill_pk)
        await self.db.delete(s)
        return {"deleted": True}

    async def accessible_skills(self, module_codes: set[str]) -> list[dict]:
        """返回绑定到指定模块的组织级 skill 列表。"""
        from app.constants.modules import module_name
        skills = await self.repo.list_org_by_modules(module_codes)
        return [
            {
                "skillPk": s.id,
                "skillId": s.skill_id,
                "skillName": s.skill_name,
                "scope": s.skill_scope,
                "moduleCode": s.binds_module_code,
                "moduleName": module_name(s.binds_module_code) or s.binds_module_code,
                "status": s.status,
                "currentVersion": s.current_version,
            }
            for s in skills
        ]
