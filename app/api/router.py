"""聚合各业务模块的 v1 路由，按模块装配（开闭原则：新增模块只在此追加一行）。"""

from fastapi import APIRouter

from app.api.v1 import (
    audit,
    auth,
    file,
    lineage,
    model_config,
    project,
    rbac,
    skill,
    user,
    user_mgmt,
)

api_router = APIRouter()

# 各模块按需暴露 routers（列表），按模块依次注册。
for module in (auth, project, file, rbac, model_config, user_mgmt, user, skill, lineage, audit):
    for r in module.routers:
        api_router.include_router(r)
