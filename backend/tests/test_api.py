from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from backend.main import create_app


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path / "issues.sqlite3")) as api:
        yield api


def report(**overrides):
    return dict(id="issue-test", title="Road damage", description="Unsafe road",
                category="pothole", ward="L Ward (Kurla)", landmark="Station",
                lat=19.07, lng=72.88, reporter="Test", severity="high", **overrides)


def test_seed(client):
    issues = client.get("/issues").json()
    assert len(issues) == 12
    assert len({i["id"] for i in issues}) == 12


def test_persistence_across_clients_and_restart(tmp_path):
    db = tmp_path / "issues.sqlite3"
    with TestClient(create_app(db)) as a:
        created = a.post("/issues", json=report())
        assert created.status_code == 201
        assert created.json()["upvotes"] == 1
        assert a.patch("/issues/issue-test/status", json={"status": "verified"}).status_code == 200
        assert a.post("/issues/issue-test/upvote", json={"voterId": "browser-a"}).json()["upvotes"] == 2
    with TestClient(create_app(db)) as b:
        issue = next(i for i in b.get("/issues").json() if i["id"] == "issue-test")
        assert issue["status"] == "verified" and issue["upvotes"] == 2
        assert b.post("/issues/issue-test/upvote", json={"voterId": "browser-a"}).json()["upvotes"] == 2
        assert b.post("/issues/issue-test/upvote", json={"voterId": "browser-b"}).json()["upvotes"] == 3
        assert len(b.get("/issues").json()) == 13


@pytest.mark.parametrize("field,value", [
    ("title", "  "), ("category", "invalid"), ("severity", "invalid"),
    ("lat", 91), ("lng", -181), ("status", "resolved"), ("upvotes", 99),
    ("id", "bad id"), ("description", ""), ("reporter", ""),
])
def test_invalid_report(client, field, value):
    assert client.post("/issues", json={**report(), field: value}).status_code == 422
    assert len(client.get("/issues").json()) == 12


def test_invalid_status_and_missing_issue(client):
    assert client.patch("/issues/issue-1/status", json={"status": "invalid"}).status_code == 422
    assert client.patch("/issues/missing/status", json={"status": "resolved"}).status_code == 404
    assert client.post("/issues/missing/upvote", json={"voterId": "a"}).status_code == 404
    assert client.post("/issues/issue-1/upvote", json={"voterId": ""}).status_code == 422


def test_duplicate_report(client):
    assert client.post("/issues", json=report()).status_code == 201
    assert client.post("/issues", json=report()).status_code == 409
    assert len(client.get("/issues").json()) == 13


def test_concurrent_votes(client):
    def vote(voter):
        return client.post("/issues/issue-1/upvote", json={"voterId": voter})
    with ThreadPoolExecutor(max_workers=8) as pool:
        responses = list(pool.map(vote, ["a"] * 5 + ["b", "c", "d"]))
    assert all(r.status_code == 200 for r in responses)
    issue = next(i for i in client.get("/issues").json() if i["id"] == "issue-1")
    assert issue["upvotes"] == 147


def test_comments_and_evidence(client):
    comment = {"id": "test-comment", "author": "Tester", "text": "Checked", "timestamp": "Just now"}
    for _ in range(2):
        res = client.post("/issues/issue-1/comments", json=comment)
        assert res.status_code == 200
    assert sum(c["id"] == "test-comment" for c in res.json()["comments"]) == 1
    res = client.patch("/issues/issue-1/evidence", json={"imageUrl": "https://example.com/evidence.png"})
    assert res.json()["imageUrl"] == "https://example.com/evidence.png"


def test_cors(client):
    res = client.options("/issues", headers={"Origin": "http://localhost:3000",
                                           "Access-Control-Request-Method": "POST"})
    assert res.status_code == 200
    assert res.headers["access-control-allow-origin"] == "http://localhost:3000"


@pytest.mark.parametrize("bad_url", [
    "javascript:alert(1)",
    "JAVASCRIPT:alert(1)",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
    "data:image/jpeg;base64,not-valid-base64!!!",
    "https://example.com/a\nb.png",
    "https://example.com/" + "a" * 2100,
    "   ",
])
def test_rejects_unsafe_image_urls(client, bad_url):
    assert client.post("/issues", json={**report(), "id": "issue-bad-img", "imageUrl": bad_url}).status_code == 422
    assert client.patch("/issues/issue-1/evidence", json={"imageUrl": bad_url}).status_code == 422


def test_accepts_compressed_photo_data_url_within_192kib_and_rejects_oversized(client):
    import base64

    # 10 KiB payload (> 5000 char Text limit that previously failed with 422)
    valid_bytes = b"\xff\xd8\xff\xe0" + b"a" * (10 * 1024)
    valid_data_url = "data:image/jpeg;base64," + base64.b64encode(valid_bytes).decode("ascii")

    created = client.post("/issues", json={**report(), "id": "issue-photo", "imageUrl": valid_data_url})
    assert created.status_code == 201
    assert created.json()["imageUrl"] == valid_data_url

    patched = client.patch("/issues/issue-1/evidence", json={"imageUrl": valid_data_url})
    assert patched.status_code == 200
    assert patched.json()["imageUrl"] == valid_data_url

    # > 192 KiB payload must be rejected
    oversized_bytes = b"\xff\xd8\xff\xe0" + b"b" * (192 * 1024)
    oversized_data_url = "data:image/jpeg;base64," + base64.b64encode(oversized_bytes).decode("ascii")
    assert client.post("/issues", json={**report(), "id": "issue-huge", "imageUrl": oversized_data_url}).status_code == 422
    assert client.patch("/issues/issue-1/evidence", json={"imageUrl": oversized_data_url}).status_code == 422


def test_health_and_single_issue(client):
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok", "issues": 12}

    single = client.get("/issues/issue-1")
    assert single.status_code == 200
    assert single.json()["id"] == "issue-1"

    assert client.get("/issues/does-not-exist").status_code == 404


def test_query_filtering_and_pagination(client):
    kurla = client.get("/issues", params={"ward": "L Ward (Kurla)"})
    assert kurla.status_code == 200
    assert len(kurla.json()) > 0
    assert all(i["ward"] == "L Ward (Kurla)" for i in kurla.json())

    potholes = client.get("/issues", params={"category": "pothole", "severity": "critical"})
    assert potholes.status_code == 200
    assert all(i["category"] == "pothole" and i["severity"] == "critical" for i in potholes.json())

    search = client.get("/issues", params={"q": "Bhandup"})
    assert search.status_code == 200
    assert len(search.json()) >= 1
    assert any("Bhandup" in i["title"] or "Bhandup" in i["landmark"] for i in search.json())

    page1 = client.get("/issues", params={"limit": 3, "offset": 0}).json()
    page2 = client.get("/issues", params={"limit": 3, "offset": 3}).json()
    assert len(page1) == 3
    assert len(page2) == 3
    assert {i["id"] for i in page1}.isdisjoint({i["id"] for i in page2})

    assert client.get("/issues", params={"limit": 0}).status_code == 422
    assert client.get("/issues", params={"limit": 201}).status_code == 422
    assert client.get("/issues", params={"offset": -1}).status_code == 422


def test_ward_stats(client):
    res = client.get("/stats/wards")
    assert res.status_code == 200
    stats = res.json()
    assert len(stats) >= 5
    assert sum(w["total"] for w in stats) == 12
    for w in stats:
        assert w["total"] == w["resolved"] + w["pending"]

