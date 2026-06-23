"""统一错误码、业务异常与异常处理器（《数据中心设计-v5》§4.4）。"""

from fastapi import Request
from fastapi.responses import JSONResponse


class ErrorCode:
    """统一错误码（见设计文档 §4.4）。"""

    SUCCESS = 0
    BAD_REQUEST = 400
    UNAUTHORIZED = 401
    FORBIDDEN = 403
    NOT_FOUND = 404
    SERVER_ERROR = 500

    USERNAME_EXISTS = 1001
    BAD_CREDENTIALS = 1002
    ACCOUNT_DISABLED = 1003
    USER_NOT_FOUND = 1004
    CANNOT_DELETE_SELF = 1005

    PROJECT_STATUS_INVALID = 2001
    PROJECT_NAME_EXISTS = 2002

    FILE_NOT_FOUND = 3001
    FILE_UPLOAD_FAILED = 3002

    MEMBER_ALREADY_ASSIGNED = 2003
    PROJECT_DELETE_FORBIDDEN = 2004

    SKILL_SLOT_CONFLICT = 4001
    SKILL_STATUS_INVALID = 4002

    ROLE_NOT_FOUND = 5001


# 错误码 -> HTTP 状态码（业务码统一映射到合适的 HTTP 状态）
_HTTP_STATUS = {
    ErrorCode.SUCCESS: 200,
    ErrorCode.BAD_REQUEST: 400,
    ErrorCode.UNAUTHORIZED: 401,
    ErrorCode.FORBIDDEN: 403,
    ErrorCode.NOT_FOUND: 404,
    ErrorCode.SERVER_ERROR: 500,
    ErrorCode.USERNAME_EXISTS: 400,
    ErrorCode.BAD_CREDENTIALS: 400,
    ErrorCode.ACCOUNT_DISABLED: 403,
    ErrorCode.USER_NOT_FOUND: 404,
    ErrorCode.CANNOT_DELETE_SELF: 400,
    ErrorCode.PROJECT_STATUS_INVALID: 400,
    ErrorCode.PROJECT_NAME_EXISTS: 400,
    ErrorCode.FILE_NOT_FOUND: 404,
    ErrorCode.FILE_UPLOAD_FAILED: 400,
    ErrorCode.MEMBER_ALREADY_ASSIGNED: 400,
    ErrorCode.PROJECT_DELETE_FORBIDDEN: 403,
    ErrorCode.SKILL_SLOT_CONFLICT: 400,
    ErrorCode.SKILL_STATUS_INVALID: 400,
    ErrorCode.ROLE_NOT_FOUND: 404,
}


class ApiError(Exception):
    """业务异常，携带统一错误码与消息。"""

    def __init__(self, code: int, message: str | None = None):
        self.code = code
        self.message = message or "error"
        super().__init__(self.message)


def api_error_handler(_: Request, exc: ApiError) -> JSONResponse:
    status = _HTTP_STATUS.get(exc.code, 400)
    return JSONResponse(
        status_code=status,
        content={"code": exc.code, "message": exc.message, "data": None},
    )
