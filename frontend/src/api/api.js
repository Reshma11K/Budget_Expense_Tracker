const API_URL = import.meta.env.VITE_API_URL?.replace(/\/$/, "");

function getApiUrl() {
  if (!API_URL) {
    throw new Error("VITE_API_URL is not configured for this deployment.");
  }

  return API_URL;
}

async function parseResponse(response) {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message = data?.detail || data?.error || `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data;
}

// ==============================
// 💰 GET INCOME
// ==============================
export async function getIncome(month) {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("No token found");
  }

  const res = await fetch(
    `${getApiUrl()}/income?month=${encodeURIComponent(month)}`,
    {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
    }
  );

  if (res.status === 401) {
    localStorage.removeItem("token");
    window.location.reload();
    throw new Error("Unauthorized");
  }

  return parseResponse(res);
}

// ==============================
// 🔐 LOGIN
// ==============================
export async function login(username, password) {
  const res = await fetch(`${getApiUrl()}/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ username, password })
  });

  return parseResponse(res);
}

// ==============================
// 🧾 GET EXPENSES
// ==============================
export async function getExpenses(month) {
  const token = localStorage.getItem("token");

  if (!token) {
    throw new Error("No token found");
  }

  const res = await fetch(
    `${getApiUrl()}/expenses?month=${encodeURIComponent(month)}`,
    {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json"
      },
    }
  );

  if (res.status === 401) {
    localStorage.removeItem("token");
    window.location.reload();
    throw new Error("Unauthorized");
  }

  return parseResponse(res);
}

// ==============================
// 🧾 GET Budget
// ==============================
export async function getBudgets(month) {
  const token = localStorage.getItem("token");

  const res = await fetch(`${getApiUrl()}/budgets?month=${encodeURIComponent(month)}`, {
    method: "GET",   // ✅ IMPORTANT
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    localStorage.removeItem("token");
    window.location.reload();
    throw new Error("Unauthorized");
  }

  return parseResponse(res);
}

export async function saveBudget(month, category, amount) {
  const token = localStorage.getItem("token");

  const res = await fetch(`${getApiUrl()}/budgets`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      month,
      category,
      amount,
      is_recurring: true
    }),
  });

  return parseResponse(res);
}
