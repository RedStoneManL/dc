from app.api.v1.auth.login_router import router as login_router
from app.api.v1.auth.router import router

routers = [login_router, router]

__all__ = ["routers"]
