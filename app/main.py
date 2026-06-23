"""AIDA 数据中心后端入口（FastAPI）。装配分层架构的 v1 路由。"""

import sys

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.router import api_router
from app.core.errors import ApiError, ErrorCode, api_error_handler
from app.core.logging import get_logger, setup_logging

setup_logging()
logger = get_logger(__name__)

# 文件系统编码自检：非 UTF-8 时中文文件名/目录名会落盘乱码（上传已做编码容错，但落盘仍依赖 locale）
_fs_enc = sys.getfilesystemencoding()
if _fs_enc.lower().replace("-", "") != "utf8":
    logger.warning(
        "文件系统编码为 %s（非 UTF-8），中文文件名/目录名可能落盘乱码；"
        "请以 UTF-8 locale 启动服务（LANG=C.UTF-8 / LC_ALL=C.UTF-8 / PYTHONUTF8=1）",
        _fs_enc,
    )

app = FastAPI(title="AIDA 数据中心", version="1.0.0", description="数据资产管理服务")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ApiError)
async def _on_api_error(request: Request, exc: ApiError):
    return api_error_handler(request, exc)


@app.exception_handler(RequestValidationError)
async def _on_validation_error(request: Request, exc: RequestValidationError):
    logger.warning(
        "Validation error on %s %s: %s",
        request.method, request.url.path, exc.errors(),
    )
    return JSONResponse(
        status_code=400,
        content={"code": ErrorCode.BAD_REQUEST, "message": "参数错误", "data": exc.errors()},
    )


@app.exception_handler(Exception)
async def _on_unhandled(request: Request, exc: Exception):
    logger.exception("Unhandled exception on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"code": ErrorCode.SERVER_ERROR, "message": "服务器内部错误，请联系管理员", "data": None},
    )


@app.get("/api/v1/health", tags=["健康检查"])
async def health():
    return {"code": 0, "message": "success", "data": {"status": "ok"}}


app.include_router(api_router)
