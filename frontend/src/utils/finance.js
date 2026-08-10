export const EXPENSE_CATEGORIES = [
  "Grocery/Utilities",
  "Credit Cards",
  "India",
  "Transport",
  "Foodgasm",
  "Wants/Need",
  "Entertainment",
  "Emergency",
  "Invest",
  "Savings",
  "Travel",
  "Gifts",
  "Others"
];

export const RECURRING_CATEGORIES = [
  "Rent",
  "Transport",
  "Internet",
  "Mobile charges",
  "Electricity",
  "Insurance",
  "Scalable Savings",
  "Other"
];

export const PAYMENT_METHODS = [
  "Cash",
  "Bank Transfer",
  "N26 V",
  "N26 R",
  "Edenred",
  "Amex",
  "Gebührenfrei",
  "Trade Republic"
];

export const FULLY_PAID_CREDIT_METHODS = ["Amex"];
export const DEFERRED_CREDIT_METHODS = ["Gebührenfrei"];
export const CREDIT_METHODS = [
  ...FULLY_PAID_CREDIT_METHODS,
  ...DEFERRED_CREDIT_METHODS
];

export function isDeferredCreditExpense(expense) {
  return DEFERRED_CREDIT_METHODS.includes(expense.payment_method);
}

export function isFullyPaidCreditExpense(expense) {
  return FULLY_PAID_CREDIT_METHODS.includes(expense.payment_method);
}

export function isPaidExpense(expense) {
  return !isDeferredCreditExpense(expense);
}

export function sumExpenses(items) {
  return items.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
}

export function isCreditCardPaymentExpense(expense) {
  return expense.category === "Credit Cards" && !isDeferredCreditExpense(expense);
}

export function getDeferredCreditCharges(expenses) {
  return expenses.filter(isDeferredCreditExpense);
}

export function getCreditCardPayments(expenses) {
  return expenses.filter(isCreditCardPaymentExpense);
}

export function getDeferredCreditTotal(expenses) {
  return sumExpenses(getDeferredCreditCharges(expenses)) - sumExpenses(getCreditCardPayments(expenses));
}
