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


def list_org_skill_dirs() -> list[Path]:
    """枚举组织级 Skill 叶子目录 {SKILL_ROOT}/org/{模块}/{skill_id}/（两级结构）。

    供 CLaw runtime-context 返回 skillPaths：扫盘列出每个 skill 目录，
    SKILL.md / skill.manifest.json / is_langgraph 的校验交由 NodeAgent。
    """
    org_root = skill_scope_root(SCOPE_ORG)
    if not org_root.is_dir():
        return []
    dirs: list[Path] = []
    for module_dir in sorted(p for p in org_root.iterdir() if p.is_dir()):
        for skill_dir in sorted(p for p in module_dir.iterdir() if p.is_dir()):
            dirs.append(skill_dir)
    return dirs
