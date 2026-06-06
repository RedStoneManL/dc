"""业务文件物理路径常量（《数据中心设计-v5》§2.3.1、§2.3.3）。

物理存储用英文目录名；前端展示用中文。所有路径集中在此，禁止散落硬编码。
"""

from pathlib import Path

from app.core.config import settings

ORG_ASSETS_DIRNAME = "org-assets"  # 组织资产（跨项目只读区）
PROJECTS_DIRNAME = "projects"  # 项目空间根


def business_root() -> Path:
    return settings.business_root_path


def org_assets_root() -> Path:
    """组织资产物理根目录 {BUSINESS_ROOT}/org-assets。"""
    return business_root() / ORG_ASSETS_DIRNAME


def project_root(project_id: str) -> Path:
    """项目物理根目录 {BUSINESS_ROOT}/projects/{project_id}（project_id = UUID32）。"""
    return business_root() / PROJECTS_DIRNAME / project_id
