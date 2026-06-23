"""项目模块入参（《数据中心设计-v5》§4.3.4 - §4.3.8、§4.3.14 成员）。"""

from typing import Any, Literal

from app.schemas.base import CamelModel

# 合同类型枚举值需与 app.constants.project.CONTRACT_TYPES 保持一致（Literal 需字面量）
ContractType = Literal["预销售合同", "标准合同"]


class MemberItem(CamelModel):
    """创建项目时批量指定的成员条目。"""
    user_id: int
    role_id: int


class ProjectCreateReq(CamelModel):
    project_name: str
    contract_type: ContractType  # 合同类型，新建必填
    bid_code: str | None = None
    customer_name: str | None = None
    project_code: str | None = None
    td_username: str | None = None
    pd_username: str | None = None
    pcm_username: str | None = None
    stage: str | None = None
    progress: int | None = None
    risk: str | None = None
    description: str | None = None
    delivery_traits: list[Any] | None = None
    members: list[MemberItem] | None = None


class ProjectUpdateReq(CamelModel):
    project_name: str | None = None
    contract_type: ContractType | None = None
    td_username: str | None = None
    pd_username: str | None = None
    pcm_username: str | None = None
    stage: str | None = None
    progress: int | None = None
    risk: str | None = None
    description: str | None = None
    delivery_traits: list[Any] | None = None


class ApproveReq(CamelModel):
    approver_id: int
    comment: str | None = None


class RejectReq(CamelModel):
    approver_id: int
    comment: str


class ArchiveReq(CamelModel):
    operator_id: int
    comment: str | None = None


class MemberAssignReq(CamelModel):
    user_id: int
    role_id: int


class RuntimeContextReq(CamelModel):
    """CLaw runtime-context 入参：token 走 Bearer 标识调用方，body 定位 user×project。"""
    user: str  # 用户名（登录响应的 user.username）
    project: str  # 项目 project_id（UUID32 去横线）
