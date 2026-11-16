from types import SimpleNamespace

from app.api.v1.endpoints import auth as auth_endpoint
from app.core.security import get_current_user
from app.main import app


def test_contact_update_requests_email_and_phone(client, monkeypatch):
    current_user = SimpleNamespace(
        id="user-123",
        email="old@example.com",
        phone="+14155550000",
        user_metadata={"full_name": "Test User"},
    )
    updated_user = SimpleNamespace(
        id="user-123",
        email="new@example.com",
        phone="+14155551111",
        user_metadata={"full_name": "Test User"},
    )

    class FakeAdmin:
        def update_user_by_id(self, user_id, attributes):
            assert user_id == "user-123"
            assert attributes == {"email": "new@example.com", "phone": "+14155551111"}
            return SimpleNamespace(user=updated_user)

    class FakeQuery:
        def update(self, attributes):
            assert attributes == {"phone_number": "+14155551111", "email": "new@example.com"}
            return self

        def eq(self, field, value):
            assert field == "email"
            assert value == "old@example.com"
            return self

        def execute(self):
            return SimpleNamespace(data=[{}])

    class FakeSupabase:
        auth = SimpleNamespace(admin=FakeAdmin())

        def table(self, name):
            assert name == "users"
            return FakeQuery()

    fake_supabase = FakeSupabase()
    app.dependency_overrides[get_current_user] = lambda: current_user
    monkeypatch.setattr(auth_endpoint, "_require_auth", lambda: fake_supabase)
    monkeypatch.setattr(
        auth_endpoint.client_service,
        "update_phone_number",
        lambda *_: SimpleNamespace(phone_number="+14155551111"),
    )
    try:
        response = client.patch(
            "/api/v1/auth/contact",
            json={"email": "new@example.com", "phone": "+14155551111"},
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 200
    assert response.json()["profile"]["email"] == "new@example.com"
    assert response.json()["profile"]["phone"] == "+14155551111"
    assert response.json()["phone_number"] == "+14155551111"
    assert response.json()["email_confirmation_required"] is True
    assert response.json()["phone_confirmation_required"] is True


def test_contact_update_rejects_phone_without_country_code(client):
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(
        id="user-123",
        email="old@example.com",
        phone=None,
        user_metadata={},
    )
    try:
        response = client.patch(
            "/api/v1/auth/contact",
            json={"phone": "4155551111"},
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 422
