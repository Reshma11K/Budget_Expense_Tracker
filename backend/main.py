from fastapi import FastAPI, Query, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

from dotenv import load_dotenv
import os

load_dotenv()

from backend.services.income_service import (
    get_all_income,
    add_income,
    delete_income,
)
from pydantic import BaseModel
from typing import Optional

from backend.services.expense_service import (
    get_all_expenses,
    add_expense,
    delete_expenses,
    delete_recurring_series,
)

from backend.services.dashboard_service import get_dashboard_summary

app = FastAPI()


def get_allowed_origins():
    configured = os.getenv("CORS_ORIGINS", "")
    origins = [origin.strip() for origin in configured.split(",") if origin.strip()]

    if origins:
        return origins

    return [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://budget-expense-tracker-pi.vercel.app",
    ]

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_origin_regex=r"https://budget-expense-tracker.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from backend.auth import create_token, verify_token

class IncomeCreate(BaseModel):
    date: str
    source: str
    category: str
    amount: float
    income_type: str

class ExpenseCreate(BaseModel):
    date: str
    name: str
    category: str
    amount: float
    payment_method: str
    expense_type: str

@app.get("/")
def root():
    return {"message": "Budget API is alive"}


from backend.services.auth_service import authenticate_user

class LoginRequest(BaseModel):
    username: str
    password: str



@app.post("/login")
def login(data: LoginRequest):
    try:
        user = authenticate_user(data.username, data.password)

        if user:
            return {"access_token": create_token(user["username"])}

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    except Exception as e:
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to complete login",
        ) from e

from backend.services.auth_service import create_user

from pydantic import BaseModel

class RegisterRequest(BaseModel):
    username: str
    password: str

@app.post("/register")
def register(data: RegisterRequest):
    try:
        create_user(data.username, data.password)
        return {"status": "user created"}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to create user. The username may already exist.",
        ) from e

from backend.services.income_service import auto_apply_recurring_income

@app.get("/income")
def get_income(month: Optional[str] = Query(None), user: str = Depends(verify_token)):
    df = get_all_income()

    if month:
        auto_apply_recurring_income(df, month)
        df = get_all_income()
        df = df[df["Month"] == month]

    return df.to_dict(orient="records")


@app.post("/income")
def create_income(income: IncomeCreate, user: str = Depends(verify_token)):
    add_income(
        income.date,
        income.source,
        income.category,
        income.amount,
        income.income_type,
    )
    return {"status": "created"}

@app.put("/income/{income_id}")
def update_income_api(income_id: int, income: IncomeCreate, user: str = Depends(verify_token)):
    from backend.services.income_service import update_income

    update_income(
        income_id,
        income.date,
        income.source,
        income.category,
        income.amount,
    )
    return {"status": "updated"}

@app.delete("/income/{income_id}")
def remove_income(income_id: int , user: str = Depends(verify_token)):
    delete_income([income_id])
    return {"status": "deleted"}

from backend.services.expense_service import auto_apply_recurring_expenses

@app.get("/expenses")
def get_expenses(month: Optional[str] = Query(None),user: str = Depends(verify_token)):
    df = get_all_expenses()

    if month:
        auto_apply_recurring_expenses(df, month)
        df = get_all_expenses()
        df = df[df["Month"] == month]

    return df.to_dict(orient="records")

@app.post("/expenses")
def create_expense(expense: ExpenseCreate, user: str = Depends(verify_token)):
    add_expense(
        expense.date,
        expense.name,
        expense.category,
        expense.amount,
        expense.payment_method,
        expense.expense_type,
    )
    return {"status": "created"}

@app.put("/expenses/{expense_id}")
def update_expense_api(expense_id: int, expense: ExpenseCreate , user: str = Depends(verify_token)):
    from backend.services.expense_service import update_expense

    update_expense(
        expense_id,
        expense.date,
        expense.name,
        expense.category,
        expense.amount,
        expense.payment_method,
    )
    return {"status": "updated"}

@app.delete("/expenses/{expense_id}")
def remove_expense(expense_id: int, user: str = Depends(verify_token)):
    delete_expenses([expense_id])
    return {"status": "deleted"}


@app.delete("/expenses/{expense_id}/series")
def remove_recurring_expense_series(expense_id: int, user: str = Depends(verify_token)):
    delete_recurring_series(expense_id)
    return {"status": "deleted"}

@app.get("/dashboard-summary")
def dashboard_summary(month: str , user: str = Depends(verify_token)):
    return get_dashboard_summary(month)



from backend.services.budget_service import (
    get_budgets_for_month,
    auto_apply_recurring_budgets
)

@app.get("/budgets")
def fetch_budgets(month: str, user: str = Depends(verify_token)):

    # 🔥 MAGIC LINE
    auto_apply_recurring_budgets(month)

    df = get_budgets_for_month(month)
    return df.to_dict(orient="records")

from backend.services.budget_service import add_or_update_budget

class BudgetUpdate(BaseModel):
    month: str
    category: str
    amount: float
    is_recurring: bool = True


@app.post("/budgets")
def save_budget(data: BudgetUpdate, user: str = Depends(verify_token)):
    print("🔥 SAVING:", data)

    add_or_update_budget(
        data.month,
        data.category,
        data.amount,
        data.is_recurring
    )

    return {"status": "saved"}
