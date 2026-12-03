# test the budget endpoints

# test if empty budget returns correct response
def test_empty_budget(client):
    response = client.get("/api/budget")

    assert response.status_code == 200
    assert response.get_json() == {
        "monthly_total": None,
    }


# test if setting a budget works correctly
def test_set_monthly_total(client):
    response = client.put(
        "/api/budget",
        json={"monthly_total": "700.00"},
    )

    assert response.status_code == 200
    assert response.get_json() == {
        "monthly_total": "700.00",
    }

    response = client.get("/api/budget")
    assert response.get_json()["monthly_total"] == "700.00"


# test if deleting a budget works correctly and returns empty budget
def test_delete_budget(client):
    client.put(
        "/api/budget",
        json={"monthly_total": "700.00"},
    )

    response = client.delete("/api/budget")

    assert response.status_code == 200
    assert response.get_json() == {"message": "Budget deleted successfully"}
    assert client.get("/api/budget").get_json() == {
        "monthly_total": None,
    }


# test if an invalid monthly budget returns 400 error
def test_invalid_monthly_budget_amount(client):
    response = client.put(
        "/api/budget",
        json={"monthly_total": "-10.00"},
    )

    assert response.status_code == 400
