from project import app
def test_pin_chat():
    app.config["TESTING"] = True

    with app.test_client() as client:
        with client.session_transaction() as session:
            session["user_id"] = 1
        response = client.patch("/api/chats/1/pin")
        assert response.status_code in (200, 404)


def test_load_chats():
    with app.test_client() as client:
        response = client.get("/api/chats")
        assert response.status_code == 200


def test_load_profile():
    with app.test_client() as client:
        response = client.get("/api/profile")
        assert response.status_code == 200