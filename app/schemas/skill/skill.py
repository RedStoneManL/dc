"""Skill 中心入参（《数据中心设计-v5》§4.3.16）。"""

from app.schemas.base import CamelModel


class SkillCreateReq(CamelModel):
    skill_id: str
    skill_scope: str
    skill_name: str
    description: str | None = None
    binds_module_code: str | None = None
    project_id: int | None = None
    owner_id: int | None = None
    extends_skill_id: str | None = None


class SkillPublishReq(CamelModel):
    version: str
    change_log: str | None = None


class SkillFusionReq(CamelModel):
    skill_id: str
    source_skill_pks: list[int]
    target_scope: str
    approver_id: int


class SkillFileWriteReq(CamelModel):
    rel_path: str
    content: str | None = None
