import { useState } from "react";
import Income from "./pages/Income.jsx";
import Expenses from "./pages/Expenses.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import Budget from "./pages/Budget.jsx";
import Credit from "./pages/Credit.jsx";

const API_URL = import.meta.env.VITE_API_URL?.replace(/\/$/, "");

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [page, setPage] = useState("dashboard");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleLogin = async () => {
    try {
      if (!API_URL) {
        throw new Error("VITE_API_URL is not configured for this deployment.");
      }

      const res = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ username, password })
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.detail || data?.error || "Login failed");
      }

      if (data.access_token) {
        localStorage.setItem("token", data.access_token);
        setToken(data.access_token);
      } else {
        alert(data?.error || "Login failed");
      }
    } catch (err) {
      console.error(err);
      alert(err.message || "Login error");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken(null);
  };

  if (!token) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleLogin();
        }}
      >
        <h2>Login</h2>

        <input
          placeholder="Username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />

        <br />
        <br />

        <input
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        <br />
        <br />

        <button type="submit">Login</button>
      </form>
    );
  }

  return (
    <div style={{ display: "flex" }}>
      <div className="sidebar">
        <h3>Budget</h3>

        <p onClick={() => setPage("dashboard")}>Dashboard</p>
        <p onClick={() => setPage("income")}>Income</p>
        <p onClick={() => setPage("expenses")}>Expenses</p>
        <p onClick={() => setPage("credit")}>Credit</p>
        <p onClick={() => setPage("budget")}>Budget</p>

        <br />
        <button onClick={handleLogout}>Logout</button>
      </div>

      <div className="main">
        {page === "dashboard" && <Dashboard />}
        {page === "income" && <Income />}
        {page === "expenses" && <Expenses />}
        {page === "credit" && <Credit />}
        {page === "budget" && <Budget />}
      </div>
    </div>
  );
}
