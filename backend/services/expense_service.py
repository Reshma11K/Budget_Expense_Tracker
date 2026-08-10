import pandas as pd
from backend.db import load_df, execute


def get_all_expenses():
    df = load_df("SELECT * FROM expenses ORDER BY date DESC")

    if df.empty:
        df["Month"] = []
        return df

    df["date"] = pd.to_datetime(df["date"], format="mixed")
    df["Month"] = df["date"].dt.to_period("M").astype(str)
    return df


def add_expense(date, name, category, amount, payment_method, expense_type):
    execute(
        """
        INSERT INTO expenses
        (date, name, category, amount, payment_method, expense_type)
        VALUES (%s,%s,%s,%s,%s,%s)
        """,
        (date, name, category, amount, payment_method, expense_type)
    )


def update_expense(id, date, name, category, amount, payment_method):
    execute(
        """
        UPDATE expenses
        SET date=%s, name=%s, category=%s,
            amount=%s, payment_method=%s
        WHERE id=%s
        """,
        (date, name, category, amount, payment_method, id)
    )


def delete_expenses(ids: list[int]):
    execute(
        "DELETE FROM expenses WHERE id = ANY(%s)",
        (ids,)
    )


def delete_recurring_series(expense_id: int):
    expense_df = get_all_expenses()

    if expense_df.empty:
        return

    match = expense_df[expense_df["id"] == expense_id]
    if match.empty:
        return

    row = match.iloc[0]

    execute(
        """
        DELETE FROM expenses
        WHERE expense_type = 'Recurring'
          AND name = %s
          AND category = %s
          AND payment_method = %s
        """,
        (row["name"], row["category"], row["payment_method"])
    )


def auto_apply_recurring_expenses(expense_df, target_month):
    recurring = expense_df[(expense_df["expense_type"] == "Recurring") & (expense_df["Month"] <= target_month)]
    recurring = recurring.sort_values("date").drop_duplicates(subset=["name", "category"], keep="last")

    if recurring.empty:
        return []

    added = []

    for _, r in recurring.iterrows():
        exists = expense_df[
            (expense_df["Month"] == target_month) &
            (expense_df["name"] == r["name"]) &
            (expense_df["category"] == r["category"])
        ]

        if exists.empty:
            execute(
                """
                INSERT INTO expenses
                (date, name, category, amount, payment_method, expense_type)
                VALUES (%s,%s,%s,%s,%s,'Recurring')
                """,
                (
                    pd.to_datetime(f"{target_month}-01"),
                    r["name"],
                    r["category"],
                    r["amount"],
                    r["payment_method"]
                )
            )
            added.append(r["name"])

    return added
