"""Optional local CivicPulse API. Run from the repository root."""
import json
import os
import sqlite3
from contextlib import asynccontextmanager, contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, StringConstraints

ROOT = Path(__file__).resolve().parent
Status = Literal["reported", "verified", "dispatched", "in_progress", "resolved"]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
Identifier = Annotated[str, StringConstraints(min_length=1, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$")]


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
    imageUrl: Text | None = None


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
    imageUrl: Text


class Issue(Report):
    status: Status
    upvotes: Annotated[int, Field(ge=0)]
    createdAt: datetime
    resolvedAt: datetime | None = None
    assignedContributor: str | None = None
    comments: list[Comment] = Field(default_factory=list)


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

    @api.get("/issues", response_model=list[Issue], response_model_exclude_none=True)
    def list_issues():
        with transaction() as db:
            return sorted((json.loads(row[0]) for row in db.execute("SELECT data FROM issues")),
                          key=lambda item: item["createdAt"], reverse=True)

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
            if change.status != issue["status"]:
                if change.status == "resolved":
                    issue["resolvedAt"] = datetime.now(timezone.utc).isoformat()
                else:
                    issue.pop("resolvedAt", None)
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
