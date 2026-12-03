# test the budget endpoints

# test if empty budget returns correct response
def test_empty_budget(client):
    response = client.get("/api/budget")

    assert response.status_code == 200
    assert response.get_json() == {
        "monthly_total": None,
        "categories": {},
    }


# test if setting a budget works correctly
def test_set_monthly_total(client):
    response = client.put(
        "/api/budget",
        json={"monthly_total": "700.00", "categories": {}},
    )

    assert response.status_code == 200
    assert response.get_json() == {
        "monthly_total": "700.00",
        "categories": {},
    }

    response = client.get("/api/budget")
    assert response.get_json()["monthly_total"] == "700.00"


# test if deleting a budget works correctly and returns empty budget
def test_delete_budget(client):
    client.put(
        "/api/budget",
        json={"monthly_total": "700.00", "categories": {"Food": "250.00"}},
    )

    response = client.delete("/api/budget")

    assert response.status_code == 200
    assert response.get_json() == {"message": "Budget deleted successfully"}
    assert client.get("/api/budget").get_json() == {
        "monthly_total": None,
        "categories": {},
    }


# test if invalid budget category returns 400 error
def test_invalid_budget_category(client):
    response = client.put(
        "/api/budget",
        json={"monthly_total": None, "categories": {"Test": "100.00"}},
    )

    assert response.status_code == 400


# test if invalid budget amount returns 400 error
def test_invalid_category_budget_amount(client):
    response = client.put(
        "/api/budget",
        json={"monthly_total": None, "categories": {"Food": "-10.00"}},
    )

    assert response.status_code == 400
