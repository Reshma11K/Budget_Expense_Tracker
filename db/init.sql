CREATE TABLE IF NOT EXISTS public.users (
    id SERIAL PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.budgets (
    id SERIAL PRIMARY KEY,
    month TEXT,
    category TEXT,
    budget NUMERIC,
    is_recurring BOOLEAN DEFAULT FALSE,
    CONSTRAINT unique_month_category UNIQUE (month, category)
);

CREATE TABLE IF NOT EXISTS public.expenses (
    id SERIAL PRIMARY KEY,
    date TEXT,
    name TEXT,
    category TEXT,
    amount NUMERIC,
    expense_type TEXT,
    payment_method TEXT
);

CREATE TABLE IF NOT EXISTS public.income (
    id SERIAL PRIMARY KEY,
    date DATE NOT NULL,
    source TEXT NOT NULL,
    category TEXT NOT NULL,
    amount NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMP WITHOUT TIME ZONE DEFAULT NOW(),
    income_type TEXT DEFAULT 'One-time',
    CONSTRAINT income_income_type_check CHECK (income_type IN ('One-time', 'Recurring'))
);

CREATE TABLE IF NOT EXISTS public.recurring_rules (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT,
    category TEXT,
    amount NUMERIC,
    date TEXT,
    payment_method TEXT,
    CONSTRAINT recurring_rules_type_check CHECK (type IN ('Income', 'Expense'))
);
