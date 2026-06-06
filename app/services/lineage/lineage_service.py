"""数据血缘服务（《数据中心设计-v5》§4.3.17）。"""

from sqlalchemy.ext.asyncio import AsyncSession

from app.repositories.lineage import FileLineageRepository


class LineageService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self.repo = FileLineageRepository(db)

    async def query(self, file_id: int, direction: str, depth: int) -> dict:
        node_ids: set[int] = {file_id}
        edges: list[dict] = []
        seen_edges: set[tuple] = set()
        frontier = {file_id}

        for _ in range(depth):
            if not frontier:
                break
            next_frontier: set[int] = set()
            if direction in ("down", "both"):
                for e in await self.repo.list_downstream(frontier):
                    key = (e.upstream_id, e.downstream_id, e.relation)
                    if key not in seen_edges:
                        seen_edges.add(key)
                        edges.append({"upstreamId": e.upstream_id, "downstreamId": e.downstream_id, "relation": e.relation})
                    if e.downstream_id and e.downstream_id not in node_ids:
                        node_ids.add(e.downstream_id)
                        next_frontier.add(e.downstream_id)
            if direction in ("up", "both"):
                for e in await self.repo.list_upstream(frontier):
                    key = (e.upstream_id, e.downstream_id, e.relation)
                    if key not in seen_edges:
                        seen_edges.add(key)
                        edges.append({"upstreamId": e.upstream_id, "downstreamId": e.downstream_id, "relation": e.relation})
                    if e.upstream_id and e.upstream_id not in node_ids:
                        node_ids.add(e.upstream_id)
                        next_frontier.add(e.upstream_id)
            frontier = next_frontier

        files = await self.repo.list_files(node_ids)
        nodes = [{"fileId": f.id, "fileLogicalName": f.file_logical_name} for f in files]
        return {"nodes": nodes, "edges": edges}
