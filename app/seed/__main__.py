"""`python -m app.seed` 入口。"""

import asyncio

from app.seed.runner import seed

if __name__ == "__main__":
    asyncio.run(seed())
