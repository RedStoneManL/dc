"""RBAC 领域常量（《数据中心设计-v5》§2.7.4）。

权限点动作集、角色稳定码、文件权限码拼装规则的单一事实来源，
供种子脚本生成权限点与角色映射、供鉴权服务比对权限码。
"""

ROLE_CODE_ADMIN = "ADMIN"

# 文件域动作集（file:{module_code}:{action}）
FILE_ACTIONS = ["list", "read", "upload", "download", "delete"]

# 其它资源域 -> 动作集（file 域按 module_code 细分另行处理）
RESOURCE_ACTIONS: dict[str, list[str]] = {
    "user": ["create", "read", "list", "update", "delete"],
    "project": ["create", "read", "list", "update", "approve", "archive"],
    "role": ["create", "read", "list", "update", "delete"],
    "permission": ["create", "read", "list", "update"],
    "member": ["create", "list", "delete"],
    "model": ["create", "read", "list", "update", "delete"],
    "skill": ["create", "read", "list", "update", "delete", "publish"],
    "lineage": ["read"],
    "audit": ["read"],
}


def file_perm(module_code: str, action: str) -> str:
    return f"file:{module_code}:{action}"
