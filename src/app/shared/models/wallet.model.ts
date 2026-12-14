export interface WalletCategory {
  id: string;
  name: string;
  defaultPercent?: number;
}

export interface WalletEntry {
  id: string;
  categoryId: string;
  amount: number; // positive = income, negative = expense
  note?: string;
  monthKey: string;
  createdAt: Date;
  batchId?: string;
}

export interface CategoryBalance {
  category: WalletCategory;
  income: number;
  expenses: number;
  balance: number;
}

export interface WalletMonthSummary {
  monthKey: string;
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  carryOver: number;
  categories: CategoryBalance[];
}

export interface WalletMonthTotals {
  monthKey: string;
  income: number;
  expenses: number;
}

export interface WalletYearSummary {
  year: number;
  totalIncome: number;
  totalExpenses: number;
  /** Income minus expenses within the year. */
  saved: number;
  /** Saved as a % of income, or null when there was no income. */
  savingsRate: number | null;
  /** Balance carried in from all earlier years. */
  carryIn: number;
  /** All 12 months, January first. */
  months: WalletMonthTotals[];
  /** Categories with any income or expenses in the year, biggest income first. */
  categories: CategoryBalance[];
}
