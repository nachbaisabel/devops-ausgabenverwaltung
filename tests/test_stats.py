def test_empty_expense_stats(client):
    response = client.get("/api/expenses/stats")

    assert response.status_code == 200
    assert response.get_json() == {
        "total_amount": "0.00",
        "count": 0,
        "by_category": {},
        "by_month": {},
        "by_year": {},
    }


def test_expense_stats(client):
    expenses = [
        {
            "title": "Lunch",
            "amount": "12.50",
            "date": "2026-11-05",
            "category": "Food",
        },
        {
            "title": "Bus",
            "amount": "3.00",
            "date": "2026-11-10",
            "category": "Transport",
        },
        {
            "title": "Dinner",
            "amount": "20.00",
            "date": "2026-12-01",
            "category": "Food",
        },
    ]

    for expense in expenses:
        response = client.post("/api/expenses", json=expense)
        assert response.status_code == 201

    response = client.get("/api/expenses/stats")

    assert response.status_code == 200
    assert response.get_json() == {
        "total_amount": "35.50",
        "count": 3,
        "by_category": {
            "Food": {"total_amount": "32.50", "count": 2},
            "Transport": {"total_amount": "3.00", "count": 1},
        },
        "by_month": {
            "2026-11": {
                "total_amount": "15.50",
                "count": 2,
                "by_category": {
                    "Food": "12.50",
                    "Transport": "3.00",
                },
            },
            "2026-12": {
                "total_amount": "20.00",
                "count": 1,
                "by_category": {
                    "Food": "20.00",
                },
            },
        },
        "by_year": {
            "2026": {
                "total_amount": "35.50",
                "count": 3,
                "by_category": {"Food": "32.50", "Transport": "3.00"},
            },
        },
    }


def test_expense_stats_groups_different_years(client):
    for date, amount in (("2025-11-01", "7.25"), ("2026-11-01", "12.50")):
        response = client.post(
            "/api/expenses",
            json={
                "title": "Expense",
                "amount": amount,
                "date": date,
                "category": "Food",
            },
        )
        assert response.status_code == 201

    stats = client.get("/api/expenses/stats").get_json()
    assert stats["by_year"] == {
        "2025": {"total_amount": "7.25", "count": 1, "by_category": {"Food": "7.25"}},
        "2026": {"total_amount": "12.50", "count": 1, "by_category": {"Food": "12.50"}},
    }
