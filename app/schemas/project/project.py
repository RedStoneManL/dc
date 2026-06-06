"""项目模块入参（《数据中心设计-v5》§4.3.4 - §4.3.8、§4.3.14 成员）。"""

from app.schemas.base import CamelModel


class ProjectCreateReq(CamelModel):
    project_name: str
    creator_id: int
    bid_code: str | None = None
    customer_name: str | None = None
    project_code: str | None = None
    td_user_id: int | None = None
    pd_user_id: int | None = None
    pcm_user_id: int | None = None


class ProjectUpdateReq(CamelModel):
    project_name: str | None = None
    td_user_id: int | None = None
    pd_user_id: int | None = None
    pcm_user_id: int | None = None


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
