"""Optional local CivicPulse API. Run from the repository root."""
import base64
import binascii
import json
import os
import re
import sqlite3
from contextlib import asynccontextmanager, contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

ROOT = Path(__file__).resolve().parent
Status = Literal["reported", "verified", "dispatched", "in_progress", "resolved"]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
Identifier = Annotated[str, StringConstraints(min_length=1, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$")]

MAX_IMAGE_URL_LENGTH = 2048
MAX_PHOTO_BYTES = 192 * 1024  # Matches MAX_PHOTO_BYTES in src/utils/photoUpload.ts
DATA_IMAGE_RE = re.compile(r"^data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$")


def validate_image_url(value: str) -> str:
    url = value.strip()
    if not url:
        raise ValueError("imageUrl must not be empty")
    if any(ch.isspace() or ord(ch) < 32 or ord(ch) == 127 for ch in url):
        raise ValueError("imageUrl must not contain whitespace or control characters")

    if url.lower().startswith("data:"):
        match = DATA_IMAGE_RE.match(url)
        if not match:
            raise ValueError("Only base64-encoded JPEG, PNG, or WebP data URLs are allowed")
        payload = match.group(2)
        if len(payload) % 4 != 0:
            raise ValueError("Invalid base64 image payload")
        # Quick upper-bound check before decoding to avoid allocating huge buffers.
        if (len(payload) // 4) * 3 > MAX_PHOTO_BYTES + 3:
            raise ValueError("Uploaded image exceeds the 192 KiB limit")
        try:
            decoded = base64.b64decode(payload, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValueError("Invalid base64 image payload") from exc
        if not (1 <= len(decoded) <= MAX_PHOTO_BYTES):
            raise ValueError("Uploaded image must be between 1 byte and 192 KiB")
        return url

    if len(url) > MAX_IMAGE_URL_LENGTH:
        raise ValueError("imageUrl exceeds maximum URL length")
    parsed = urlsplit(url)
    if parsed.scheme.lower() not in ("http", "https") or not parsed.netloc:
        raise ValueError("imageUrl must use http(s) or a supported image data URL")
    return url


ImageUrl = Annotated[str, AfterValidator(validate_image_url)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Report(Input):
    id: Identifier
    title: Text
    description: Text
    category: Literal["pothole", "waterlogging", "streetlight", "drainage", "garbage"]
    status: Literal["reported"] = "reported"
    ward: Text
    landmark: Text
    lat: Annotated[float, Field(ge=-90, le=90, allow_inf_nan=False)]
    lng: Annotated[float, Field(ge=-180, le=180, allow_inf_nan=False)]
    reporter: Text
    severity: Literal["low", "medium", "high", "critical"]
    imageUrl: ImageUrl | None = None


class StatusChange(Input):
    status: Status


class Vote(Input):
    voterId: Identifier


class Comment(Input):
    id: Identifier
    author: Text
    text: Text
    timestamp: Text


class Evidence(Input):
    imageUrl: ImageUrl


class Issue(Report):
    status: Status
    upvotes: Annotated[int, Field(ge=0)]
    createdAt: datetime
    assignedContributor: str | None = None
    comments: list[Comment] = Field(default_factory=list)


class HealthStatus(BaseModel):
    status: Literal["ok"]
    issues: Annotated[int, Field(ge=0)]


class WardStats(BaseModel):
    ward: str
    total: Annotated[int, Field(ge=0)]
    resolved: Annotated[int, Field(ge=0)]
    pending: Annotated[int, Field(ge=0)]
    critical: Annotated[int, Field(ge=0)]


def create_app(db_path: str | Path | None = None) -> FastAPI:
    database = Path(db_path or os.environ.get("CIVICPULSE_DB", ROOT / "civicpulse.sqlite3"))

    @contextmanager
    def transaction(write=False):
        db = sqlite3.connect(database, timeout=5)
        try:
            with db:
                db.execute("PRAGMA foreign_keys = ON")
                if write:
                    db.execute("BEGIN IMMEDIATE")
                yield db
        finally:
            db.close()

    @asynccontextmanager
    async def lifespan(_app):
        with transaction(True) as db:
            db.execute("CREATE TABLE IF NOT EXISTS issues (id TEXT PRIMARY KEY, data TEXT NOT NULL)")
            db.execute("""CREATE TABLE IF NOT EXISTS votes (
                issue_id TEXT NOT NULL REFERENCES issues(id), voter_id TEXT NOT NULL,
                PRIMARY KEY (issue_id, voter_id))""")
            if not db.execute("SELECT 1 FROM issues LIMIT 1").fetchone():
                seed = json.loads((ROOT.parent / "src/data/seedIssues.json").read_text(encoding="utf-8"))
                now = datetime.now(timezone.utc)
                for item in seed:
                    item["createdAt"] = (now - timedelta(hours=item.pop("ageHours"))).isoformat()
                    db.execute("INSERT INTO issues VALUES (?, ?)", (item["id"], json.dumps(item)))
        yield

    api = FastAPI(title="CivicPulse API", lifespan=lifespan)
    origins = os.environ.get("CIVICPULSE_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173").split(",")
    api.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in origins],
                       allow_methods=["GET", "POST", "PATCH"], allow_headers=["Content-Type"])

    def get(db, issue_id):
        row = db.execute("SELECT data FROM issues WHERE id = ?", (issue_id,)).fetchone()
        if row is None:
            raise HTTPException(404, "Issue not found")
        return json.loads(row[0])

    def save(db, issue):
        db.execute("UPDATE issues SET data = ? WHERE id = ?", (json.dumps(issue), issue["id"]))
        return issue

    @api.get("/health", response_model=HealthStatus)
    def health():
        with transaction() as db:
            count = db.execute("SELECT COUNT(*) FROM issues").fetchone()[0]
            return {"status": "ok", "issues": count}

    @api.get("/stats/wards", response_model=list[WardStats])
    def ward_stats():
        with transaction() as db:
            rows = db.execute(
                """
                SELECT
                    json_extract(data, '$.ward') AS ward,
                    COUNT(*) AS total,
                    SUM(CASE WHEN json_extract(data, '$.status') = 'resolved' THEN 1 ELSE 0 END) AS resolved,
                    SUM(CASE WHEN json_extract(data, '$.status') != 'resolved' THEN 1 ELSE 0 END) AS pending,
                    SUM(CASE WHEN json_extract(data, '$.status') != 'resolved'
                              AND json_extract(data, '$.severity') = 'critical' THEN 1 ELSE 0 END) AS critical
                FROM issues
                GROUP BY ward
                ORDER BY total DESC, ward ASC
                """
            ).fetchall()
            return [
                {
                    "ward": row[0],
                    "total": row[1],
                    "resolved": row[2],
                    "pending": row[3],
                    "critical": row[4],
                }
                for row in rows
            ]

    @api.get("/issues", response_model=list[Issue], response_model_exclude_none=True)
    def list_issues(
        ward: Text | None = None,
        category: Literal["pothole", "waterlogging", "streetlight", "drainage", "garbage"] | None = None,
        severity: Literal["low", "medium", "high", "critical"] | None = None,
        status: Status | None = None,
        q: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)] | None = None,
        limit: Annotated[int | None, Query(ge=1, le=200)] = None,
        offset: Annotated[int, Query(ge=0)] = 0,
    ):
        clauses: list[str] = []
        params: list[object] = []

        if ward is not None:
            clauses.append("json_extract(data, '$.ward') = ?")
            params.append(ward)
        if category is not None:
            clauses.append("json_extract(data, '$.category') = ?")
            params.append(category)
        if severity is not None:
            clauses.append("json_extract(data, '$.severity') = ?")
            params.append(severity)
        if status is not None:
            clauses.append("json_extract(data, '$.status') = ?")
            params.append(status)
        if q is not None:
            escaped_q = q.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
            like = f"%{escaped_q}%"
            clauses.append(
                "(LOWER(json_extract(data, '$.title')) LIKE ? ESCAPE '\\' "
                "OR LOWER(json_extract(data, '$.description')) LIKE ? ESCAPE '\\' "
                "OR LOWER(json_extract(data, '$.landmark')) LIKE ? ESCAPE '\\')"
            )
            params.extend([like, like, like])

        where = f"WHERE {' AND '.join(clauses)} " if clauses else ""
        sql = f"SELECT data FROM issues {where}ORDER BY json_extract(data, '$.createdAt') DESC"
        if limit is not None:
            sql += " LIMIT ? OFFSET ?"
            params.extend([limit, offset])
        elif offset > 0:
            sql += " LIMIT -1 OFFSET ?"
            params.append(offset)

        with transaction() as db:
            return [json.loads(row[0]) for row in db.execute(sql, params)]

    @api.get("/issues/{issue_id}", response_model=Issue, response_model_exclude_none=True)
    def get_issue(issue_id: Identifier):
        with transaction() as db:
            return get(db, issue_id)

    @api.post("/issues", status_code=201, response_model=Issue, response_model_exclude_none=True)
    def create_issue(report: Report):
        with transaction(True) as db:
            if db.execute("SELECT 1 FROM issues WHERE id = ?", (report.id,)).fetchone():
                raise HTTPException(409, "Issue ID already exists")
            issue = report.model_dump(exclude_none=True)
            issue.update(upvotes=1, createdAt=datetime.now(timezone.utc).isoformat(),
                         assignedContributor="SWoC Contributor Pool", comments=[])
            db.execute("INSERT INTO issues VALUES (?, ?)", (report.id, json.dumps(issue)))
            return issue

    @api.patch("/issues/{issue_id}/status", response_model=Issue, response_model_exclude_none=True)
    def update_status(issue_id: str, change: StatusChange):
        with transaction(True) as db:
            issue = get(db, issue_id)
            issue["status"] = change.status
            return save(db, issue)

    @api.post("/issues/{issue_id}/upvote", response_model=Issue, response_model_exclude_none=True)
    def upvote(issue_id: str, vote: Vote):
        with transaction(True) as db:
            issue = get(db, issue_id)
            inserted = db.execute("INSERT OR IGNORE INTO votes VALUES (?, ?)", (issue_id, vote.voterId))
            if inserted.rowcount:
                issue["upvotes"] += 1
            return save(db, issue)

    @api.post("/issues/{issue_id}/comments", response_model=Issue, response_model_exclude_none=True)
    def add_comment(issue_id: str, comment: Comment):
        with transaction(True) as db:
            issue = get(db, issue_id)
            comments = issue.setdefault("comments", [])
            if not any(c["id"] == comment.id for c in comments):
                comments.append(comment.model_dump())
            return save(db, issue)

    @api.patch("/issues/{issue_id}/evidence", response_model=Issue, response_model_exclude_none=True)
    def update_evidence(issue_id: str, evidence: Evidence):
        with transaction(True) as db:
            issue = get(db, issue_id)
            issue["imageUrl"] = evidence.imageUrl
            return save(db, issue)

    return api


app = create_app()
