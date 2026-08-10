import { useEffect, useState } from "react";
import { getExpenses } from "../api/api";
import {
  DEFERRED_CREDIT_METHODS,
  FULLY_PAID_CREDIT_METHODS,
  getCreditCardPayments,
  getDeferredCreditCharges,
  getDeferredCreditTotal,
  isFullyPaidCreditExpense,
  sumExpenses
} from "../utils/finance";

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

export default function Credit() {
  const months = generateMonths();
  const [month, setMonth] = useState(months[months.length - 2]);
  const [expenses, setExpenses] = useState([]);

  useEffect(() => {
    getExpenses(month)
      .then((res) => {
        setExpenses(Array.isArray(res) ? res : []);
      })
      .catch((err) => {
        console.error("Credit expense fetch failed:", err);
        setExpenses([]);
      });
  }, [month]);

  const deferredCreditExpenses = getDeferredCreditCharges(expenses);
  const creditPayments = getCreditCardPayments(expenses);
  const amexExpenses = expenses.filter(isFullyPaidCreditExpense);

  const deferredChargesTotal = sumExpenses(deferredCreditExpenses);
  const paymentTotal = sumExpenses(creditPayments);
  const deferredTotal = getDeferredCreditTotal(expenses);
  const amexTotal = sumExpenses(amexExpenses);
  const recurringDeferredTotal = sumExpenses(
    deferredCreditExpenses.filter((item) => item.expense_type === "Recurring")
  );
  const variableDeferredTotal = sumExpenses(
    deferredCreditExpenses.filter((item) => item.expense_type !== "Recurring")
  );

  const methodBreakdown = DEFERRED_CREDIT_METHODS
    .map((method) => ({
      method,
      total: sumExpenses(
        deferredCreditExpenses.filter((item) => item.payment_method === method)
      )
    }))
    .filter((item) => item.total > 0);

  return (
    <div className="card">
      <h2>Credit Tracking</h2>

      <div className="filters" style={{ marginBottom: "15px" }}>
        <select value={month} onChange={(e) => setMonth(e.target.value)}>
          {months.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>

      <div className="summary-grid">
        <div className="summary-card summary-card-warn">
          <span className="summary-label">Outstanding Deferred Credit</span>
          <strong>EUR {deferredTotal.toFixed(2)}</strong>
        </div>

        <div className="summary-card">
          <span className="summary-label">Credit Charges</span>
          <strong>EUR {deferredChargesTotal.toFixed(2)}</strong>
        </div>

        <div className="summary-card">
          <span className="summary-label">Credit Payments</span>
          <strong>EUR {paymentTotal.toFixed(2)}</strong>
        </div>

        <div className="summary-card">
          <span className="summary-label">{FULLY_PAID_CREDIT_METHODS.join(", ")} Paid In Full</span>
          <strong>EUR {amexTotal.toFixed(2)}</strong>
        </div>
      </div>

      <div className="card" style={{ marginTop: "20px" }}>
        <h3>How This Works</h3>
        <p>
          Charges on {DEFERRED_CREDIT_METHODS.join(", ")} stay separate from paid-out expenses so the
          dashboard does not treat them like cash already gone. Any expense in the
          `Credit Cards` category is treated as a repayment and reduces this balance. Amex still stays
          in normal spend because you pay it in full.
        </p>
      </div>

      <div className="dashboard-grid" style={{ marginTop: "20px" }}>
        <div className="card">
          <h3>By Card</h3>
          {methodBreakdown.length === 0 ? (
            <p>No deferred credit charges this month.</p>
          ) : (
            <div className="stack-list">
              {methodBreakdown.map((item) => (
                <div key={item.method} className="list-row">
                  <span>{item.method}</span>
                  <strong>EUR {item.total.toFixed(2)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h3>Repayments This Month</h3>
          {creditPayments.length === 0 ? (
            <p>No credit-card payments this month.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Name</th>
                    <th>Payment Method</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {creditPayments.map((item) => (
                    <tr key={item.id}>
                      <td>{item.date?.split("T")[0]}</td>
                      <td>{item.name}</td>
                      <td>{item.payment_method}</td>
                      <td>EUR {Number(item.amount).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card">
          <h3>Open Credit Charges</h3>
          {deferredCreditExpenses.length === 0 ? (
            <p>No open credit charges this month.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Card</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {deferredCreditExpenses.map((item) => (
                    <tr key={item.id}>
                      <td>{item.date?.split("T")[0]}</td>
                      <td>{item.name}</td>
                      <td>{item.expense_type}</td>
                      <td>{item.payment_method}</td>
                      <td>EUR {Number(item.amount).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: "20px" }}>
        <h3>Charge Mix</h3>
        <p>
          Variable credit: EUR {variableDeferredTotal.toFixed(2)}. Recurring credit: EUR {recurringDeferredTotal.toFixed(2)}.
        </p>
      </div>
    </div>
  );
}
