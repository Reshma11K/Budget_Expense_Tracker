def test_health_root(client):
    res = client.get("/")
    assert res.status_code == 200
    assert res.json() == {"message": "Budget API is alive"}


def test_auth_required_on_protected_routes(client):
    res = client.get("/income")
    assert res.status_code in (401, 403)


def test_register_and_login_flow(client):
    reg = client.post("/register", json={"username": "alice", "password": "Password123!"})
    assert reg.status_code == 200

    bad = client.post("/login", json={"username": "alice", "password": "wrong"})
    assert bad.status_code == 401

    good = client.post("/login", json={"username": "alice", "password": "Password123!"})
    assert good.status_code == 200
    assert "access_token" in good.json()


def test_income_expense_budget_and_dashboard_summary(client, auth_headers):
    r_inc = client.post(
        "/income",
        json={
            "date": "2026-12-01",
            "source": "Salary",
            "category": "Job",
            "amount": 3000.0,
            "income_type": "One-time",
        },
        headers=auth_headers,
    )
    assert r_inc.status_code == 200

    r_exp = client.post(
        "/expenses",
        json={
            "date": "2026-12-05",
            "name": "Groceries",
            "category": "Food",
            "amount": 125.50,
            "payment_method": "Card",
            "expense_type": "One-time",
        },
        headers=auth_headers,
    )
    assert r_exp.status_code == 200

    r_bud = client.post(
        "/budgets",
        json={
            "month": "2026-12",
            "category": "Food",
            "amount": 500.0,
            "is_recurring": True,
        },
        headers=auth_headers,
    )
    assert r_bud.status_code == 200

    incomes = client.get("/income?month=2026-12", headers=auth_headers)
    assert incomes.status_code == 200
    assert len(incomes.json()) == 1

    expenses = client.get("/expenses?month=2026-12", headers=auth_headers)
    assert expenses.status_code == 200
    assert len(expenses.json()) == 1

    budgets = client.get("/budgets?month=2026-12", headers=auth_headers)
    assert budgets.status_code == 200
    assert len(budgets.json()) == 1
    assert float(budgets.json()[0]["budget"]) == 500.0

    summary = client.get("/dashboard-summary?month=2026-12", headers=auth_headers)
    assert summary.status_code == 200
    data = summary.json()
    assert data["income_total"] == 3000.0
    assert data["expense_total"] == 125.50
    assert data["balance"] == 2874.50
