import { useEffect, useState } from "react";
import { getExpenses } from "../api/api";
import {
  EXPENSE_CATEGORIES,
  RECURRING_CATEGORIES,
  PAYMENT_METHODS,
  getCreditCardPayments,
  getDeferredCreditCharges,
  getDeferredCreditTotal,
  isDeferredCreditExpense,
  isFullyPaidCreditExpense,
  sumExpenses
} from "../utils/finance";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function generateMonths() {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const months = [];

  for (let i = 1; i <= month; i += 1) {
    months.push(`${year}-${String(i).padStart(2, "0")}`);
  }

  if (month < 12) {
    months.push(`${year}-${String(month + 1).padStart(2, "0")}`);
  }

  return months;
}

export default function Expenses() {
  const months = generateMonths();

  const [month, setMonth] = useState(months[months.length - 2]);
  const [data, setData] = useState([]);
  const [editedData, setEditedData] = useState([]);
  const [tab, setTab] = useState("Variable");
  const [category, setCategory] = useState("");
  const [name, setName] = useState("");
  const [payment, setPayment] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortField, setSortField] = useState("amount");
  const [sortAsc, setSortAsc] = useState(true);
  const [newItem, setNewItem] = useState({
    date: "",
    name: "",
    category: "",
    amount: "",
    payment_method: ""
  });

  useEffect(() => {
    getExpenses(month)
      .then((res) => {
        const safe = Array.isArray(res) ? res : [];
        setData(safe);
        setEditedData(safe);
      })
      .catch((err) => {
        console.error("Expense fetch failed:", err);
        setData([]);
        setEditedData([]);
      });
  }, [month]);

  const categoryOptions = tab === "Recurring"
    ? RECURRING_CATEGORIES
    : EXPENSE_CATEGORIES;

  const variableData = editedData.filter((item) => item.expense_type === "Variable");
  const recurringData = editedData.filter((item) => item.expense_type === "Recurring");
  const creditData = editedData.filter(isDeferredCreditExpense);

  const baseData = tab === "Variable"
    ? variableData
    : tab === "Recurring"
      ? recurringData
      : creditData;

  const filteredData = baseData
    .filter((item) => {
      const itemDate = item.date?.split("T")[0];

      return (
        (category ? item.category === category : true) &&
        (name ? item.name === name : true) &&
        (payment ? item.payment_method === payment : true) &&
        (startDate ? itemDate >= startDate : true) &&
        (endDate ? itemDate <= endDate : true)
      );
    })
    .sort((a, b) => {
      if (sortField === "amount") {
        return sortAsc ? a.amount - b.amount : b.amount - a.amount;
      }

      if (sortField === "date") {
        return sortAsc
          ? new Date(a.date) - new Date(b.date)
          : new Date(b.date) - new Date(a.date);
      }

      return 0;
    });

  const paidExpenseTotal = sumExpenses(data.filter((item) => !isDeferredCreditExpense(item)));
  const deferredCreditCharges = getDeferredCreditCharges(data);
  const creditPayments = getCreditCardPayments(data);
  const creditChargeTotal = getDeferredCreditTotal(data);
  const amexPaidTotal = sumExpenses(data.filter(isFullyPaidCreditExpense));

  const handleAddExpense = async () => {
    const token = localStorage.getItem("token");

    if (!newItem.date || !newItem.name || !newItem.amount) {
      alert("Fill required fields");
      return;
    }

    try {
      const res = await fetch(`${API_URL}/expenses`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...newItem,
          amount: Number(newItem.amount),
          expense_type: tab === "Credit" ? "Variable" : tab
        })
      });

      if (!res.ok) {
        throw new Error("Failed");
      }

      const updated = await getExpenses(month);
      setData(updated);
      setEditedData(updated);
      setNewItem({
        date: "",
        name: "",
        category: "",
        amount: "",
        payment_method: ""
      });
    } catch (err) {
      console.error(err);
      alert("Error adding expense");
    }
  };

  const handleSave = async () => {
    const token = localStorage.getItem("token");

    for (const item of editedData) {
      await fetch(`${API_URL}/expenses/${item.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          ...item,
          amount: Number(item.amount),
          expense_type: item.expense_type
        })
      });
    }

    const refreshed = await getExpenses(month);
    setData(refreshed);
    setEditedData(refreshed);
  };

  const handleDelete = async () => {
    const token = localStorage.getItem("token");

    for (const item of editedData.filter((entry) => entry.Delete)) {
      const deletePath = item.expense_type === "Recurring"
        ? `${API_URL}/expenses/${item.id}/series`
        : `${API_URL}/expenses/${item.id}`;

      await fetch(deletePath, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
    }

    const refreshed = await getExpenses(month);
    setData(refreshed);
    setEditedData(refreshed);
  };

  return (
    <div className="card">
      <h2>Expenses</h2>

      <div className="tab-row">
        <button onClick={() => setTab("Variable")}>Variable</button>
        <button onClick={() => setTab("Recurring")}>Recurring</button>
        <button onClick={() => setTab("Credit")}>Credit Charges</button>
      </div>

      <div className="summary-grid" style={{ marginBottom: "15px" }}>
        <div className="summary-card">
          <span className="summary-label">Paid-Out Spend</span>
          <strong>EUR {paidExpenseTotal.toFixed(2)}</strong>
        </div>

        <div className="summary-card summary-card-warn">
          <span className="summary-label">Deferred Credit</span>
          <strong>EUR {creditChargeTotal.toFixed(2)}</strong>
        </div>

        <div className="summary-card">
          <span className="summary-label">Amex Paid In Full</span>
          <strong>EUR {amexPaidTotal.toFixed(2)}</strong>
        </div>

        <div className="summary-card">
          <span className="summary-label">Credit Payments</span>
          <strong>EUR {sumExpenses(creditPayments).toFixed(2)}</strong>
        </div>
      </div>

      <div className="card" style={{ marginBottom: "15px" }}>
        <h3>Add {tab === "Credit" ? "Variable" : tab} Expense</h3>

        <input
          type="date"
          value={newItem.date}
          onChange={(e) => setNewItem({ ...newItem, date: e.target.value })}
        />

        <input
          placeholder="Name"
          value={newItem.name}
          onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
        />

        <select
          value={newItem.category}
          onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
        >
          <option value="">Category</option>
          {categoryOptions.map((item) => <option key={item}>{item}</option>)}
        </select>

        <select
          value={newItem.payment_method}
          onChange={(e) => setNewItem({ ...newItem, payment_method: e.target.value })}
        >
          <option value="">Payment</option>
          {PAYMENT_METHODS.map((item) => <option key={item}>{item}</option>)}
        </select>

        <input
          type="number"
          placeholder="Amount"
          value={newItem.amount}
          onChange={(e) => setNewItem({ ...newItem, amount: e.target.value })}
        />

        <button onClick={handleAddExpense}>Add</button>
      </div>

      <div className="filters">
        <select value={month} onChange={(e) => setMonth(e.target.value)}>
          {months.map((item) => <option key={item}>{item}</option>)}
        </select>

        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">All Categories</option>
          {[...new Set(data.map((item) => item.category))].map((item) => <option key={item}>{item}</option>)}
        </select>

        <select value={name} onChange={(e) => setName(e.target.value)}>
          <option value="">All Names</option>
          {[...new Set(data.map((item) => item.name))].map((item) => <option key={item}>{item}</option>)}
        </select>

        <select value={payment} onChange={(e) => setPayment(e.target.value)}>
          <option value="">All Payments</option>
          {[...new Set(data.map((item) => item.payment_method))].map((item) => <option key={item}>{item}</option>)}
        </select>

        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />

        <select value={sortField} onChange={(e) => setSortField(e.target.value)}>
          <option value="amount">Sort by Amount</option>
          <option value="date">Sort by Date</option>
        </select>

        <button onClick={() => setSortAsc(!sortAsc)}>
          {sortAsc ? "Asc" : "Desc"}
        </button>

        <button onClick={() => {
          setCategory("");
          setName("");
          setPayment("");
          setStartDate("");
          setEndDate("");
        }}
        >
          Reset
        </button>
      </div>

      {filteredData.length === 0 ? (
        <p>
          {tab === "Credit"
            ? "No deferred credit charges found for this month."
            : "No expenses found."}
        </p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Name</th>
                <th>Category</th>
                <th>Payment</th>
                <th>Amount</th>
                <th>Delete</th>
              </tr>
            </thead>

            <tbody>
              {filteredData.map((item) => (
                <tr key={item.id}>
                  <td>
                    <input
                      type="date"
                      value={item.date?.split("T")[0]}
                      onChange={(e) => {
                        setEditedData(editedData.map((row) => (
                          row.id === item.id ? { ...row, date: e.target.value } : row
                        )));
                      }}
                    />
                  </td>

                  <td>
                    <input
                      value={item.name}
                      onChange={(e) => {
                        setEditedData(editedData.map((row) => (
                          row.id === item.id ? { ...row, name: e.target.value } : row
                        )));
                      }}
                    />
                  </td>

                  <td>
                    <select
                      value={item.category}
                      onChange={(e) => {
                        setEditedData(editedData.map((row) => (
                          row.id === item.id ? { ...row, category: e.target.value } : row
                        )));
                      }}
                    >
                      {(item.expense_type === "Recurring" ? RECURRING_CATEGORIES : EXPENSE_CATEGORIES)
                        .map((option) => <option key={option}>{option}</option>)}
                    </select>
                  </td>

                  <td>
                    <select
                      value={item.payment_method}
                      onChange={(e) => {
                        setEditedData(editedData.map((row) => (
                          row.id === item.id ? { ...row, payment_method: e.target.value } : row
                        )));
                      }}
                    >
                      {PAYMENT_METHODS.map((option) => <option key={option}>{option}</option>)}
                    </select>
                  </td>

                  <td>
                    <input
                      type="number"
                      value={item.amount}
                      onChange={(e) => {
                        setEditedData(editedData.map((row) => (
                          row.id === item.id ? { ...row, amount: e.target.value } : row
                        )));
                      }}
                    />
                  </td>

                  <td>
                    <input
                      type="checkbox"
                      onChange={(e) => {
                        setEditedData(editedData.map((row) => (
                          row.id === item.id ? { ...row, Delete: e.target.checked } : row
                        )));
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ marginTop: "10px" }}>
        <button onClick={handleSave}>Save</button>
        <button onClick={handleDelete}>Delete</button>
      </div>

      {tab === "Credit" && (
        <p style={{ marginTop: "12px", color: "#94a3b8" }}>
          Deferred credit equals card charges of EUR {sumExpenses(deferredCreditCharges).toFixed(2)}
          minus credit-card payments of EUR {sumExpenses(creditPayments).toFixed(2)}.
        </p>
      )}
    </div>
  );
}
