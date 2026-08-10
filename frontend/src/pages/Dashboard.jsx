import { useEffect, useState } from "react";
import { getIncome, getExpenses, getBudgets } from "../api/api";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  Legend
} from "recharts";
import {
  getDeferredCreditCharges,
  getDeferredCreditTotal,
  isPaidExpense,
  sumExpenses
} from "../utils/finance";
import { getCacheVersion } from "../utils/cache";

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

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444"];

const Info = ({ text }) => (
  <span title={text} style={{ cursor: "help", marginLeft: "5px" }}>
    i
  </span>
);


export default function Dashboard() {
  const months = generateMonths();
  const [month, setMonth] = useState(months[months.length - 2]);

  const [income, setIncome] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [trendData, setTrendData] = useState([]);

  const [budgets, setBudgets] = useState({});

  const [corpus, setCorpus] = useState(
    Number(localStorage.getItem("corpus")) || 0
  );
  const [showCorpusEdit, setShowCorpusEdit] = useState(false);
  const [budgets] = useState(
    JSON.parse(localStorage.getItem("budgets")) || {}
  );

  useEffect(() => {
    localStorage.setItem("corpus", corpus);
  }, [corpus]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      return;
    }

    Promise.all([getIncome(month), getExpenses(month)]).then(([inc, exp]) => {
      setIncome(inc || []);
      setExpenses(exp || []);
    });
  }, [month]);

  useEffect(() => {
    const load = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        return;
      }

      const data = [];

      for (const currentMonth of months) {
        const inc = await getIncome(currentMonth);
        const exp = await getExpenses(currentMonth);
        const paidExpenses = (exp || []).filter(isPaidExpense);
        const deferredCreditCharges = getDeferredCreditCharges(exp || []);

        data.push({
          month: currentMonth,
          income: sumExpenses(inc || []),
          paidExpenses: sumExpenses(paidExpenses),
          deferredCredit: getDeferredCreditTotal(exp || []),
          deferredCreditCharges: sumExpenses(deferredCreditCharges),
          committedSpend: sumExpenses(exp || [])
        });
  // ==============================
  // FETCH CURRENT MONTH (CACHED)
  // ==============================
 const version = getCacheVersion();

 useEffect(() => {
  const token = localStorage.getItem("token");
  if (!token) return;

  const cacheKey = `dashboard-${month}-v${version}`;

  const cached = localStorage.getItem(cacheKey);

  if (cached) {
    const parsed = JSON.parse(cached);
    setIncome(parsed.income || []);
    setExpenses(parsed.expenses || []);
    return;
  }

  Promise.all([getIncome(month), getExpenses(month)])
    .then(([inc, exp]) => {
      setIncome(inc || []);
      setExpenses(exp || []);

      localStorage.setItem(
        cacheKey,
        JSON.stringify({
          income: inc || [],
          expenses: exp || []
        })
      );
    });
}, [month, version]);

  // ==============================
  // FETCH TREND DATA (CACHED FIXED)
  // ==============================
        //const version = getCacheVersion();
    useEffect(() => {
      const token = localStorage.getItem("token");
      if (!token) return;

      const cacheKey = `trendData-v${version}`;
      const cached = localStorage.getItem(cacheKey);

      if (cached) {
        setTrendData(JSON.parse(cached));
        return;
      }

      const load = async () => {
        let data = [];

        for (let m of months) {
          const inc = await getIncome(m);
          const exp = await getExpenses(m);

          data.push({
            month: m,
            income: (inc || []).reduce((s, i) => s + i.amount, 0),
            expenses: (exp || []).reduce((s, e) => s + e.amount, 0)
          });
        }

        setTrendData(data);
        localStorage.setItem(cacheKey, JSON.stringify(data));
      };

      load();
    }, [version]);

    useEffect(() => {
      const token = localStorage.getItem("token");
      if (!token) return;

      getBudgets(month)
        .then((res) => {
          const mapped = {};
          res.forEach((b) => {
            mapped[b.category] = b.budget;
          });
          setBudgets(mapped);
        })
        .catch(() => setBudgets({}));
    }, [month]);


  const totalIncome = sumExpenses(income);
  const paidExpenses = expenses.filter(isPaidExpense);
  const deferredCreditExpenses = getDeferredCreditCharges(expenses);
  const paidExpenseTotal = sumExpenses(paidExpenses);
  const deferredCreditTotal = getDeferredCreditTotal(expenses);
  const totalCommittedSpend = paidExpenseTotal + deferredCreditTotal;
  const availableBalance = totalIncome - paidExpenseTotal;

  const previousMonths = trendData.filter((item) => item.month < month);
  const previousSavings = previousMonths.reduce((sum, item) => {
    return sum + (item.income - item.paidExpenses);
  }, 0);
  const totalBalance = corpus + previousSavings + availableBalance;

  const recurringExpenses = paidExpenses.filter(
    (item) => item.expense_type === "Recurring"
  );
  const variableExpenses = paidExpenses.filter(
    (item) => item.expense_type !== "Recurring"
  );

  const recurringTotal = sumExpenses(recurringExpenses);
  const variableTotal = sumExpenses(variableExpenses);

  const today = new Date();
  const day = today.getDate();
  const daysInMonth = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0
  ).getDate();

  let projectedPaidExpenses = paidExpenseTotal;

  if (day > 7) {
    const avgDaily = variableTotal / day;
    const projectedVariable = avgDaily * daysInMonth;
    projectedPaidExpenses = recurringTotal + projectedVariable;
  }

  const projectedBalance = totalIncome - projectedPaidExpenses;

  const weeklyData = (() => {
    const base = {
      1: { week: "W1", amount: 0 },
      2: { week: "W2", amount: 0 },
      3: { week: "W3", amount: 0 },
      4: { week: "W4", amount: 0 },
      5: { week: "W5", amount: 0 }
    };

    paidExpenses.forEach((item) => {
      if (!item.date) {
        return;
      }

      const date = new Date(item.date);
      if (Number.isNaN(date.getTime())) {
        return;
      }

      const week = Math.ceil(date.getDate() / 7);
      if (base[week]) {
        base[week].amount += Number(item.amount) || 0;
  const projectedBalance = totalIncome - projectedExpenses;

  // ==============================
  // DATA PREP (FIXED WEEKLY)
  // ==============================
  const weeklyData = (() => {
    const base = {
      1: { week: "W1", amount: 0 },
      2: { week: "W2", amount: 0 },
      3: { week: "W3", amount: 0 },
      4: { week: "W4", amount: 0 },
      5: { week: "W5", amount: 0 },
    };

    expenses.forEach((e) => {
      if (!e.date) return;

      const date = new Date(e.date);
      if (isNaN(date)) return;

      const week = Math.ceil(date.getDate() / 7);

      if (base[week]) {
        base[week].amount += Number(e.amount) || 0;
      }
    });

    return Object.values(base);
  })();

  const categoryData = Object.entries(
    paidExpenses.reduce((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + item.amount;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  const typeData = [
    { name: "Recurring", value: recurringTotal },
    { name: "Variable", value: variableTotal }
  ];

const budgetData = Object.entries(
  expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {})
)
.map(([category, spent]) => {
  const budget = budgets[category];

  if (!budget || budget <= 0) return null;

  return {
    category,
    spent,
    budget
  };
})
.filter(Boolean);

  // ==============================
  // 📈 WEALTH GRAPH
  // ==============================
  let runningTotal = corpus;
  const wealthData = trendData.map((item) => {
    const monthlyBalance = item.income - item.paidExpenses;
    runningTotal += monthlyBalance;

    return {
      month: item.month,
      wealth: runningTotal
    };
  });

  const budgetData = Object.entries(
    paidExpenses.reduce((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + item.amount;
      return acc;
    }, {})
  )
    .map(([category, spent]) => {
      const budget = budgets[category];

      if (!budget || budget <= 0) {
        return null;
      }

      return { category, spent, budget };
    })
    .filter(Boolean);

  const overBudget = budgetData.filter((item) => item.spent > item.budget);

  // ==============================
  // UI (UNCHANGED)
  // ==============================
  return (
    <div className="card">
      <h2>Dashboard</h2>

      <select value={month} onChange={(e) => setMonth(e.target.value)}>
        {months.map((item) => <option key={item}>{item}</option>)}
      </select>

      <h3>This Month</h3>

      <div className="summary-grid">
        <div className="summary-card">
          Income EUR {totalIncome.toFixed(2)}
          <Info text="Total income this month" />
        </div>

        <div className="summary-card">
          Paid-Out Spend EUR {paidExpenseTotal.toFixed(2)}
          <Info text="Expenses that have already left cash accounts, including Amex" />
        </div>

        <div className="summary-card summary-card-warn">
          Deferred Credit EUR {deferredCreditTotal.toFixed(2)}
          <Info text="Deferred card charges minus any Credit Cards repayments logged this month" />
        </div>

        <div className="summary-card">
          Available Balance EUR {availableBalance.toFixed(2)}
          <Info text="Income minus paid-out spend" />
        </div>

        <div className="summary-card">
          Committed Spend EUR {totalCommittedSpend.toFixed(2)}
          <Info text="Paid-out spend plus deferred credit charges" />
        </div>

        <div className="summary-card">
          Projected Balance EUR {projectedBalance.toFixed(2)}
          <Info text="Estimated end-of-month balance using paid-out expenses only" />
        </div>

        <div className="summary-card">
          Total Balance EUR {totalBalance.toFixed(2)}
          <Info text="Corpus plus historical paid savings plus this month's available balance" />
        </div>
      </div>

      <div className="card" style={{ marginTop: "15px" }}>
        <h3>Credit Status</h3>
        <p>
          Deferred credit stays out of your cash balance until it is actually paid. Amex remains in
          paid-out spend because it is settled in full. Entries in the `Credit Cards` category reduce
          deferred credit because they represent card repayment.
        </p>
      </div>

      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <div className="card">💰 Income €{totalIncome.toFixed(2)}</div>
        <div className="card">🧾 Expenses €{totalExpenses.toFixed(2)}</div>
        <div className="card">📊 Balance €{balance.toFixed(2)}</div>
        <div className="card">🔮 Predicted €{projectedBalance.toFixed(2)}</div>
        <div className="card">🏦 Total €{totalBalance.toFixed(2)}</div>
      </div>

      <div style={{ marginTop: "10px", opacity: 0.7 }}>
        <span onClick={() => setShowCorpusEdit(!showCorpusEdit)} style={{ cursor: "pointer" }}>
          Corpus
        </span>

        {showCorpusEdit && (
          <input
            type="number"
            value={corpus}
            onChange={(e) => setCorpus(Number(e.target.value))}
            style={{ marginLeft: "10px", width: "100px" }}
          />
        )}
      </div>

      <h3>Budget Status</h3>

      {budgetData.length === 0 ? (
        <p style={{ color: "#9ca3af" }}>
          No budgets set. Go to Budget tab to enable tracking.
        </p>
      ) : overBudget.length > 0 ? (
        <ul>
          <li>{overBudget.length} categories over budget</li>
          {overBudget.slice(0, 3).map((item) => (
            <li key={item.category}>
              {item.category}: Over by EUR {(item.spent - item.budget).toFixed(0)}
            </li>
          ))}
        </ul>
      ) : (
        <p>All tracked categories are within budget.</p>
      )}

      {budgetData.length > 0 && (
        <>
          <h3>Budget vs Actual</h3>
      <h3>🎯 Budget vs Actual</h3>

        {budgetData.length > 0 ? (
          <BarChart width={700} height={300} data={budgetData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="category" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="budget" fill="#22c55e" />
            <Bar dataKey="spent" fill="#ef4444" />
          </BarChart>
        </>
      )}

      <div className="dashboard-grid" style={{ marginTop: "20px" }}>
        ) : (
          <p style={{ color: "#9ca3af" }}>
            No budgets set yet
          </p>
        )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginTop: "20px" }}>
        <div>
          <h4>Weekly Paid Spending</h4>
          <BarChart width={400} height={250} data={weeklyData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="week" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="amount" fill="#6366f1" />
          </BarChart>
        </div>

        <div>
          <h4>Paid Category Breakdown</h4>
          <BarChart width={400} height={250} data={categoryData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" fill="#ef4444" />
          </BarChart>
        </div>
      </div>

      <div className="dashboard-grid">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
        <div>
          <h4>Income vs Paid-Out Spend</h4>
          <BarChart
            width={400}
            height={250}
            data={[
              { name: "Income", amount: totalIncome },
              { name: "Paid Spend", amount: paidExpenseTotal },
              { name: "Deferred Credit", amount: deferredCreditTotal }
            ]}
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="amount" fill="#22c55e" />
          </BarChart>
        </div>

        <div>
          <h4>Recurring vs Variable</h4>
          <PieChart width={300} height={250}>
            <Pie
              data={typeData}
              dataKey="value"
              nameKey="name"
              outerRadius={80}
              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            >
              {typeData.map((_, index) => (
                <Cell key={index} fill={COLORS[index]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </div>
      </div>

      <h3>Monthly Trend</h3>
      <h3>📈 Monthly Trend</h3>
      <LineChart width={700} height={300} data={trendData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="month" />
        <YAxis />
        <Tooltip />
        <Legend />
        <Line dataKey="income" stroke="#22c55e" />
        <Line dataKey="paidExpenses" stroke="#ef4444" />
        <Line dataKey="deferredCredit" stroke="#f59e0b" />
      </LineChart>

      <h3>Wealth Over Time</h3>
      <h3>🏦 Wealth Over Time</h3>
      <LineChart width={700} height={300} data={wealthData}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="month" />
        <YAxis />
        <Tooltip />
        <Legend />
        <Line dataKey="wealth" stroke="#6366f1" strokeWidth={3} />
      </LineChart>
    </div>
  );
}
