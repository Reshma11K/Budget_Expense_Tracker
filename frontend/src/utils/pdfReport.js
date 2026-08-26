import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

// 2026-08-24 - Download PDF feature: shared currency format so PDF figures match the Dashboard display.
const formatCurrency = (value) => `EUR ${(Number(value) || 0).toFixed(2)}`;

// 2026-08-24 - Download PDF feature: preserve the stored calendar date without timezone conversion.
const formatDate = (value) => (value ? String(value).slice(0, 10) : "-");

function addSectionTitle(doc, title, startY) {
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = startY;

  if (y > pageHeight - 32) {
    doc.addPage();
    y = 20;
  }

  doc.setFontSize(13);
  doc.setTextColor(31, 41, 55);
  doc.text(title, 14, y);
  return y + 5;
}

function addTable(doc, options) {
  autoTable(doc, {
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.5, overflow: "linebreak" },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    margin: { left: 14, right: 14 },
    ...options
  });

  return (doc.lastAutoTable?.finalY || 20) + 10;
}

function getBudgetRows(budgets, paidExpenses) {
  const spentByCategory = paidExpenses.reduce((totals, expense) => {
    const category = expense.category || "Uncategorised";
    totals[category] = (totals[category] || 0) + (Number(expense.amount) || 0);
    return totals;
  }, {});

  return [...new Set([...Object.keys(budgets), ...Object.keys(spentByCategory)])]
    .sort()
    .map((category) => {
      const budget = Number(budgets[category]) || 0;
      const spent = spentByCategory[category] || 0;
      return [
        category,
        formatCurrency(budget),
        formatCurrency(spent),
        budget === 0 ? "Not set" : spent > budget ? "Over budget" : "Within budget"
      ];
    });
}

function shortLabel(value) {
  const label = String(value || "-");
  return label.length > 14 ? `${label.slice(0, 12)}..` : label;
}

function limitChartData(data, maximum = 10) {
  if (data.length <= maximum) {
    return data;
  }

  const visible = data.slice(0, maximum - 1);
  const otherValue = data.slice(maximum - 1).reduce((total, item) => total + (Number(item.value) || 0), 0);
  return [...visible, { name: "Other", value: otherValue }];
}

// 2026-08-26 - Download PDF feature: draws Dashboard bar charts as crisp PDF vectors instead of screen captures.
function drawBarChart(doc, { title, data, series, startY }) {
  const x = 20;
  const y = startY + 10;
  const width = 170;
  const height = 48;
  const values = data.flatMap((item) => series.map((entry) => Number(item[entry.key]) || 0));
  const maximum = Math.max(...values, 1);
  const groupWidth = width / Math.max(data.length, 1);
  const barWidth = Math.max(2, Math.min(10, (groupWidth - 3) / series.length));

  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text(title, 14, startY);
  doc.setDrawColor(156, 163, 175);
  doc.line(x, y, x, y + height);
  doc.line(x, y + height, x + width, y + height);
  doc.setFontSize(6);
  doc.text(formatCurrency(maximum), 1, y + 2);
  doc.text("EUR 0.00", 1, y + height);

  data.forEach((item, itemIndex) => {
    const groupX = x + itemIndex * groupWidth + 2;
    series.forEach((entry, seriesIndex) => {
      const amount = Number(item[entry.key]) || 0;
      const barHeight = (amount / maximum) * height;
      doc.setFillColor(...entry.color);
      doc.rect(groupX + seriesIndex * barWidth, y + height - barHeight, barWidth - 0.8, barHeight, "F");
    });
    doc.setTextColor(75, 85, 99);
    doc.text(shortLabel(item.name), groupX, y + height + 5, { maxWidth: groupWidth - 2 });
  });

  let legendX = 20;
  series.forEach((entry) => {
    doc.setFillColor(...entry.color);
    doc.rect(legendX, y + height + 12, 3, 3, "F");
    doc.setTextColor(75, 85, 99);
    doc.text(entry.label, legendX + 5, y + height + 14.5);
    legendX += doc.getTextWidth(entry.label) + 16;
  });

  return startY + 76;
}

// 2026-08-26 - Download PDF feature: draws the Dashboard trend and wealth charts with PDF vector lines.
function drawLineChart(doc, { title, data, series, startY }) {
  const x = 20;
  const y = startY + 10;
  const width = 170;
  const height = 48;
  const values = data.flatMap((item) => series.map((entry) => Number(item[entry.key]) || 0));
  const maximum = Math.max(...values, 1);
  const minimum = Math.min(...values, 0);
  const range = maximum - minimum || 1;
  const pointGap = data.length > 1 ? width / (data.length - 1) : width;

  doc.setFontSize(11);
  doc.setTextColor(31, 41, 55);
  doc.text(title, 14, startY);
  doc.setDrawColor(156, 163, 175);
  doc.line(x, y, x, y + height);
  doc.line(x, y + height, x + width, y + height);
  doc.setFontSize(6);
  doc.text(formatCurrency(maximum), 1, y + 2);
  doc.text(formatCurrency(minimum), 1, y + height);

  series.forEach((entry) => {
    doc.setDrawColor(...entry.color);
    doc.setFillColor(...entry.color);
    data.forEach((item, index) => {
      const pointX = x + index * pointGap;
      const pointY = y + height - (((Number(item[entry.key]) || 0) - minimum) / range) * height;
      if (index > 0) {
        const previous = data[index - 1];
        const previousY = y + height - (((Number(previous[entry.key]) || 0) - minimum) / range) * height;
        doc.line(pointX - pointGap, previousY, pointX, pointY);
      }
      doc.circle(pointX, pointY, 1, "F");
    });
  });

  data.forEach((item, index) => {
    doc.setTextColor(75, 85, 99);
    doc.text(shortLabel(item.name), x + index * pointGap - 3, y + height + 5, { maxWidth: pointGap });
  });

  let legendX = 20;
  series.forEach((entry) => {
    doc.setFillColor(...entry.color);
    doc.rect(legendX, y + height + 12, 3, 3, "F");
    doc.setTextColor(75, 85, 99);
    doc.text(entry.label, legendX + 5, y + height + 14.5);
    legendX += doc.getTextWidth(entry.label) + 16;
  });

  return startY + 76;
}

// 2026-08-26 - Download PDF feature: adds every Dashboard graph to dedicated PDF pages using the live Dashboard data.
function addDashboardCharts(doc, { budgetData, weeklyData, categoryData, typeData, trendData, wealthData, summary }) {
  doc.addPage();
  doc.setFontSize(16);
  doc.setTextColor(31, 41, 55);
  doc.text("Dashboard Charts", 14, 18);
  let cursor = 30;

  cursor = drawBarChart(doc, {
    title: "Budget vs Actual",
    data: limitChartData(budgetData.map((item) => ({ name: item.category, budget: item.budget, spent: item.spent }))),
    series: [
      { key: "budget", label: "Budget", color: [34, 197, 94] },
      { key: "spent", label: "Spent", color: [239, 68, 68] }
    ],
    startY: cursor
  });
  cursor = drawBarChart(doc, {
    title: "Weekly Paid Spending",
    data: weeklyData.map((item) => ({ name: item.week, amount: item.amount })),
    series: [{ key: "amount", label: "Paid spending", color: [99, 102, 241] }],
    startY: cursor
  });
  cursor = drawBarChart(doc, {
    title: "Paid Category Breakdown",
    data: limitChartData(categoryData),
    series: [{ key: "value", label: "Paid spending", color: [239, 68, 68] }],
    startY: cursor
  });

  doc.addPage();
  doc.setFontSize(16);
  doc.setTextColor(31, 41, 55);
  doc.text("Dashboard Charts (continued)", 14, 18);
  cursor = 30;
  cursor = drawBarChart(doc, {
    title: "Income vs Paid-Out Spend",
    data: [
      { name: "Income", amount: summary.totalIncome },
      { name: "Paid Spend", amount: summary.paidExpenseTotal },
      { name: "Deferred Credit", amount: summary.deferredCreditTotal }
    ],
    series: [{ key: "amount", label: "Amount", color: [34, 197, 94] }],
    startY: cursor
  });
  cursor = drawBarChart(doc, {
    title: "Recurring vs Variable",
    data: typeData.map((item) => ({ name: item.name, amount: item.value })),
    series: [{ key: "amount", label: "Amount", color: [245, 158, 11] }],
    startY: cursor
  });
  drawLineChart(doc, {
    title: "Monthly Trend",
    data: trendData.map((item) => ({ name: item.month, income: item.income, paid: item.paidExpenses, credit: item.deferredCredit })),
    series: [
      { key: "income", label: "Income", color: [34, 197, 94] },
      { key: "paid", label: "Paid spend", color: [239, 68, 68] },
      { key: "credit", label: "Deferred credit", color: [245, 158, 11] }
    ],
    startY: cursor
  });

  doc.addPage();
  doc.setFontSize(16);
  doc.setTextColor(31, 41, 55);
  doc.text("Dashboard Wealth Chart", 14, 18);
  drawLineChart(doc, {
    title: "Wealth Over Time",
    data: wealthData.map((item) => ({ name: item.month, wealth: item.wealth })),
    series: [{ key: "wealth", label: "Wealth", color: [99, 102, 241] }],
    startY: 30
  });
}

// 2026-08-24 - Download PDF feature: creates the multi-page Dashboard, Income, and Expenses report in the browser.
export function downloadDashboardPdf({
  month,
  summary,
  budgets,
  paidExpenses,
  budgetData,
  weeklyData,
  categoryData,
  typeData,
  trendData,
  wealthData,
  income,
  expenses
}) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const generatedAt = new Date().toLocaleString();

  doc.setFontSize(18);
  doc.setTextColor(31, 41, 55);
  doc.text("Budget and Expense Report", 14, 18);
  doc.setFontSize(10);
  doc.setTextColor(75, 85, 99);
  doc.text(`Reporting month: ${month}`, 14, 25);
  doc.text(`Generated: ${generatedAt}`, 14, 30);

  let cursor = addSectionTitle(doc, "Dashboard Overview", 40);
  cursor = addTable(doc, {
    startY: cursor,
    head: [["Metric", "Amount"]],
    body: [
      ["Income", formatCurrency(summary.totalIncome)],
      ["Paid-out spend", formatCurrency(summary.paidExpenseTotal)],
      ["Deferred credit", formatCurrency(summary.deferredCreditTotal)],
      ["Available balance", formatCurrency(summary.availableBalance)],
      ["Committed spend", formatCurrency(summary.totalCommittedSpend)],
      ["Projected balance", formatCurrency(summary.projectedBalance)],
      ["Total balance", formatCurrency(summary.totalBalance)]
    ]
  });

  addDashboardCharts(doc, {
    budgetData,
    weeklyData,
    categoryData,
    typeData,
    trendData,
    wealthData,
    summary
  });

  doc.addPage();
  cursor = 20;

  cursor = addSectionTitle(doc, "Budget Status", cursor);
  cursor = addTable(doc, {
    startY: cursor,
    head: [["Category", "Budget", "Spent", "Status"]],
    body: getBudgetRows(budgets, paidExpenses)
  });

  cursor = addSectionTitle(doc, "Spending Breakdown", cursor);
  cursor = addTable(doc, {
    startY: cursor,
    head: [["Type", "Amount"]],
    body: typeData.map((item) => [item.name, formatCurrency(item.value)])
  });
  cursor = addTable(doc, {
    startY: cursor,
    head: [["Week", "Paid spending"]],
    body: weeklyData.map((item) => [item.week, formatCurrency(item.amount)])
  });
  cursor = addTable(doc, {
    startY: cursor,
    head: [["Category", "Paid spending"]],
    body: categoryData.map((item) => [item.name || "Uncategorised", formatCurrency(item.value)])
  });

  cursor = addSectionTitle(doc, "Monthly Trend and Wealth", cursor);
  cursor = addTable(doc, {
    startY: cursor,
    head: [["Month", "Income", "Paid spend", "Deferred credit", "Wealth"]],
    body: trendData.map((item, index) => [
      item.month,
      formatCurrency(item.income),
      formatCurrency(item.paidExpenses),
      formatCurrency(item.deferredCredit),
      formatCurrency(wealthData[index]?.wealth)
    ])
  });

  cursor = addSectionTitle(doc, "Income Entries", cursor);
  cursor = addTable(doc, {
    startY: cursor,
    head: [["Date", "Source", "Category", "Type", "Amount"]],
    body: income.map((item) => [
      formatDate(item.date),
      item.source || "-",
      item.category || "-",
      item.income_type || "One-time",
      formatCurrency(item.amount)
    ])
  });

  cursor = addSectionTitle(doc, "Expense Entries", cursor);
  addTable(doc, {
    startY: cursor,
    head: [["Date", "Name", "Category", "Payment method", "Type", "Amount"]],
    body: expenses.map((item) => [
      formatDate(item.date),
      item.name || "-",
      item.category || "-",
      item.payment_method || "-",
      item.expense_type || "-",
      formatCurrency(item.amount)
    ])
  });

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(`Budget report - Page ${page} of ${pageCount}`, 14, 290);
  }

  doc.save(`budget-report-${month}.pdf`);
}
