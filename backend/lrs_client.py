"""
LRS Client — Connection to TRAX LRS via xAPI REST API
Compatible with any xAPI 1.0.3 / 2.0 compliant LRS
"""

import os
import httpx
import base64
from typing import Optional


class LRSClient:
    def __init__(self):
        self.base_url = os.getenv("LRS_URL", "http://localhost:8080/xapi")
        user     = os.getenv("LRS_USER", "admin")
        password = os.getenv("LRS_PASS", "secret")
        token = base64.b64encode(f"{user}:{password}".encode()).decode()
        self.headers = {
            "Authorization": f"Basic {token}",
            "X-Experience-API-Version": "1.0.3",
            "Content-Type": "application/json"
        }

    async def ping(self) -> bool:
        """Check LRS connectivity"""
        try:
            async with httpx.AsyncClient(timeout=5) as client:
                r = await client.get(f"{self.base_url}/about", headers=self.headers)
                return r.status_code == 200
        except Exception:
            return False

    async def get_statements(
        self,
        limit: int = 100,
        course: Optional[str] = None,
        actor_email: Optional[str] = None,
        verb: Optional[str] = None,
        since: Optional[str] = None,
    ) -> list:
        """
        Fetch xAPI statements from the LRS.
        Handles pagination automatically via the 'more' field.
        """
        params = {"limit": min(limit, 1000)}
        if course:
            params["activity"] = course
        if actor_email:
            params["agent"] = f'{{"mbox":"mailto:{actor_email}"}}'
        if verb:
            params["verb"] = f"https://adlnet.gov/expapi/verbs/{verb}"
        if since:
            params["since"] = since

        all_statements = []
        url = f"{self.base_url}/statements"

        async with httpx.AsyncClient(timeout=30) as client:
            while url and len(all_statements) < limit:
                r = await client.get(url, headers=self.headers, params=params)
                if r.status_code != 200:
                    break
                data = r.json()
                statements = data.get("statements", [])
                all_statements.extend(statements)
                # Follow pagination cursor
                more = data.get("more")
                url = f"{self.base_url}{more}" if more else None
                params = {}   # params are already embedded in the 'more' URL

        return all_statements[:limit]

    async def post_statement(self, statement: dict) -> str:
        """Post a single xAPI statement to the LRS (useful for testing)"""
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.post(
                f"{self.base_url}/statements",
                headers=self.headers,
                json=statement
            )
            r.raise_for_status()
            ids = r.json()
            return ids[0] if ids else None

    async def get_statement(self, statement_id: str) -> dict:
        """Fetch a single statement by its UUID"""
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.get(
                f"{self.base_url}/statements",
                headers=self.headers,
                params={"statementId": statement_id}
            )
            r.raise_for_status()
            return r.json()
