"""Skill 文件物理路径常量（《数据中心设计-v5》§2.3.2）。

本期仅落地组织级 org/；project/、personal/ 保留占位，本期不产数据。
"""

from pathlib import Path

from app.core.config import settings

SCOPE_ORG = "org"
SCOPE_PROJECT = "project"
SCOPE_PERSONAL = "personal"
SKILL_SCOPES = [SCOPE_ORG, SCOPE_PROJECT, SCOPE_PERSONAL]


def skill_root() -> Path:
    return settings.skill_root_path


def skill_scope_root(scope: str) -> Path:
    return skill_root() / scope


def org_skill_package(module_code: str | None, skill_id: str) -> Path:
    """组织级 Skill 包目录 {SKILL_ROOT}/org/{业务模块}/{skill_id}/。"""
    sub = module_code or "_base"
    return skill_scope_root(SCOPE_ORG) / sub / skill_id
