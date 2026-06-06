"""ORM 模型聚合（《数据中心设计-v5》§3.2，共 15 张表）。

按业务模块分子包组织；此处全量 re-export，作为 Base.metadata 的统一注册入口
（Alembic / create_all 经 app.core.db.registry 导入本包即可拿到全部表）。
"""

from app.models.audit import AuditLog
from app.models.auth import User
from app.models.file import File, FsNode
from app.models.lineage import FileLineage
from app.models.model_config import ModelConfig
from app.models.project import Project, UserProjectRole
from app.models.rbac import Permission, Role, RolePermission
from app.models.skill import Skill, SkillBinding, SkillFusionRecord, SkillVersion

__all__ = [
    "User",
    "Project",
    "UserProjectRole",
    "Role",
    "Permission",
    "RolePermission",
    "ModelConfig",
    "File",
    "FsNode",
    "Skill",
    "SkillVersion",
    "SkillBinding",
    "SkillFusionRecord",
    "FileLineage",
    "AuditLog",
]
