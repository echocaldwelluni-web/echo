def test_health_endpoint(client):
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["server"] == "ok"
    assert data["backend"] in {"ok", "unreachable"}


def test_health_v1_endpoint(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["server"] == "ok"
