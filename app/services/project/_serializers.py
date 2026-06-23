"""项目模块共用序列化（合成复用，避免各 service 重复拼字典）。"""

from app.models.project import Project, UserProjectRole
from app.models.rbac import Role


def iso(dt):
    return dt.isoformat() if dt else None


def project_dict(p: Project, user_map: dict[int, str] | None = None) -> dict:
    """序列化项目对象。user_map 为 {user_id: username} 映射，传入时补全用户名字段。"""
    def _name(uid: int | None) -> str | None:
        if uid is None or not user_map:
            return None
        return user_map.get(uid)

    return {
        "id": p.id,
        "projectId": p.project_id,
        "projectName": p.project_name,
        "bidCode": p.bid_code,
        "customerName": p.customer_name,
        "projectCode": p.project_code,
        "status": p.status,
        "contractType": p.contract_type,
        "stage": p.stage,
        "progress": p.progress or 0,
        "risk": p.risk or "low",
        "description": p.description,
        "deliveryTraits": p.delivery_traits,
        "creatorId": p.creator_id,
        "creatorName": _name(p.creator_id),
        "tdUserId": p.td_user_id,
        "tdName": _name(p.td_user_id),
        "pdUserId": p.pd_user_id,
        "pdName": _name(p.pd_user_id),
        "pcmUserId": p.pcm_user_id,
        "pcmName": _name(p.pcm_user_id),
        "rootPath": p.root_path,
        "createdAt": iso(p.created_at),
        "updatedAt": iso(p.updated_at),
    }


def member_dict(row: tuple) -> dict:
    upr: UserProjectRole = row[0]
    user = row[1]
    role: Role = row[2]
    return {
        "userProjectRoleId": upr.id,
        "userId": user.id,
        "username": user.username,
        "roleCode": role.role_code,
        "roleName": role.role_name,
    }
