export type TransactionType =
  | 'expense'
  | 'income'
  | 'transfer'
  | 'debt_payment'
  | 'debt_receivable';

export interface Transaction {
  id: string;
  userId?: string;
  amount: number; // in Toman
  currency: 'تومان' | 'ریال';
  type: TransactionType;
  bankId: string;
  bankName: string;
  toBankId?: string;
  toBankName?: string;
  debtId?: string;
  personName?: string;
  categoryId: string;
  categoryName: string;
  description: string;
  tags: string[];
  project?: string;
  merchant?: string;
  paymentType?: string;
  date: string; // ISO date string (YYYY-MM-DD or full ISO)
  createdAt: string;
  updatedAt?: string;
  isDeleted?: boolean; // Soft delete flag
  deletedAt?: string; // Soft delete timestamp
  source: 'voice' | 'manual' | 'smart_query';
  voiceTranscript?: string;
  aiConfidence?: number;
}

export interface Bank {
  id: string;
  name: string;
  code?: string;
  initialBalance?: number; // موجودی اولیه
  balance: number; // موجودی لحظه‌ای محاسبه‌شده
  accountNumber?: string;
  cardColor: string; // Tailwind gradient / color class or hex
  accentColor?: string;
  iconName?: string;
  isDefault?: boolean;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  bgLight: string;
  isCustom?: boolean;
  type: 'expense' | 'income';
}

export interface Tag {
  id: string;
  name: string;
  color?: string;
  count: number;
}

export type DebtType = 'payable' | 'receivable'; // payable = بدهی به دیگران, receivable = طلب از دیگران
export type DebtStatus = 'open' | 'partial' | 'paid';

export interface Debt {
  id: string;
  userId?: string;
  personName: string;
  amount: number; // کل مبلغ
  remainingAmount: number; // مانده تسویه‌نشده
  paidAmount: number; // تسویه‌شده
  type: DebtType;
  description: string;
  date: string; // تاریخ ثبت ISO
  dueDate?: string; // تاریخ سررسید ISO
  status: DebtStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface Budget {
  id: string;
  userId?: string;
  title: string;
  period: 'monthly' | 'yearly' | 'project';
  month?: string; // e.g. "1403-06" or current
  categoryId?: string;
  categoryName?: string;
  project?: string;
  amount: number; // سقف بودجه به تومان
  alertThreshold?: number; // درصد هشدار (مثلاً ۸۰ درصد)
  createdAt: string;
  updatedAt?: string;
}

export interface BudgetStatus {
  budget: Budget;
  spentAmount: number;
  remainingAmount: number;
  percentage: number;
  status: 'safe' | 'warning' | 'danger';
}

export interface FinancialHealthScore {
  score: number; // 0 - 100
  grade: 'عالی' | 'خوب' | 'متوسط' | 'نیازمند توجه' | 'A' | 'B' | 'C' | 'D' | 'F';
  statusText?: string;
  savingsRate?: number;
  debtToAssetRatio?: number;
  emergencyFundMonths?: number;
  insights?: string[];
  recommendations?: string[];
}

export interface RecurringTransaction {
  id: string;
  userId?: string;
  title: string;
  amount: number;
  type: 'expense' | 'income';
  categoryId: string;
  categoryName: string;
  bankId: string;
  bankName: string;
  frequency: 'monthly' | 'weekly' | 'yearly' | 'daily';
  dayOfMonth?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface SmartAlert {
  id: string;
  title: string;
  message: string;
  type: 'warning' | 'danger' | 'info' | 'success';
  category?: 'budget' | 'debt' | 'balance' | 'anomaly' | 'general';
  relatedEntity?: string;
  entityId?: string;
  createdAt?: string;
  date?: string;
  isRead?: boolean;
  actionLabel?: string;
  actionTab?: string;
}

export type VoiceState =
  | 'IDLE'
  | 'ASK_AMOUNT'
  | 'LISTEN_AMOUNT'
  | 'ASK_BANK'
  | 'LISTEN_BANK'
  | 'ASK_TO_BANK'
  | 'LISTEN_TO_BANK'
  | 'ASK_PERSON'
  | 'LISTEN_PERSON'
  | 'ASK_REASON'
  | 'LISTEN_REASON'
  | 'ANALYZE'
  | 'CONFIRM'
  | 'SAVE'
  | 'SUCCESS'
  | 'ERROR';

export interface VoiceDraft {
  intentType?:
    | 'expense'
    | 'income'
    | 'transfer'
    | 'debt_create'
    | 'debt_payment'
    | 'budget_create'
    | 'balance_set';
  amount?: number | null;
  bankName?: string;
  bankId?: string;
  isNewBank?: boolean;
  toBankName?: string;
  toBankId?: string;
  personName?: string;
  debtType?: DebtType;
  debtId?: string;
  description?: string;
  categoryName?: string;
  categoryId?: string;
  isNewCategory?: boolean;
  tags?: string[];
  isNewTags?: string[];
  project?: string;
  merchant?: string;
  paymentType?: string;
  type?: TransactionType;
  budgetPeriod?: 'monthly' | 'yearly' | 'project';
  rawTranscript?: string;
  confidence?: number;
  nextAssistantPrompt?: string;
  confirmationPrompt?: string;
  missingFields?: string[];
  isAmbiguous?: boolean;
  ambiguityReason?: string;
}

export interface StructuredDateRange {
  type:
    | 'all'
    | 'today'
    | 'yesterday'
    | 'this_week'
    | 'last_week'
    | 'this_month'
    | 'last_month'
    | 'last_3_months'
    | 'last_6_months'
    | 'this_year'
    | 'last_year'
    | 'year_to_date'
    | 'persian_month'
    | 'persian_season'
    | 'custom'
    | 'relative';
  value?: string;
  persianMonth?: string; // e.g. "مرداد", "شهریور", "تیر", ...
  persianSeason?: string; // e.g. "بهار", "تابستان", "پاییز", "زمستان"
  startDate?: string; // ISO date string
  endDate?: string; // ISO date string
  label?: string;
}

export interface StructuredQuery {
  intent:
    | 'expense_report'
    | 'income_report'
    | 'net_cash_flow'
    | 'category_breakdown'
    | 'bank_breakdown'
    | 'project_breakdown'
    | 'tag_breakdown'
    | 'daily_trend'
    | 'weekly_trend'
    | 'monthly_trend'
    | 'annual_trend'
    | 'time_comparison'
    | 'top_transactions'
    | 'threshold_transactions'
    | 'project_detail'
    | 'transaction_search'
    | 'debt_report'
    | 'budget_report'
    | 'bank_balance_report'
    | 'general_report';
  dateRange: StructuredDateRange;
  project?: string;
  category?: string;
  bank?: string;
  tag?: string;
  personName?: string;
  debtType?: 'payable' | 'receivable' | 'all';
  merchant?: string;
  searchKeyword?: string;
  transactionType?: 'expense' | 'income' | 'transfer' | 'debt_payment' | 'debt_receivable' | 'all';
  minAmount?: number;
  maxAmount?: number;
  sortBy?: 'amount_desc' | 'amount_asc' | 'date_desc' | 'date_asc';
  limit?: number;
  groupBy?: 'category' | 'bank' | 'project' | 'tag' | 'month' | 'day' | 'week' | 'none';
}

export interface SmartReportComparison {
  currentPeriodLabel: string;
  previousPeriodLabel: string;
  currentPeriodTotal: number;
  previousPeriodTotal: number;
  difference: number;
  percentageChange: number;
  changeDirection: 'increase' | 'decrease' | 'unchanged';
}

export interface SmartReportProjectDetail {
  projectName: string;
  totalCost: number;
  transactionCount: number;
  topCategory?: { name: string; amount: number; percentage: number };
  highestPayment?: { description: string; amount: number; bankName: string; date: string };
  topBank?: { name: string; amount: number; percentage: number };
  currentMonthCost: number;
  lastMonthCost: number;
  monthOverMonthChange: number;
}

export interface SmartReportChartConfig {
  type: 'bar' | 'pie' | 'line' | 'comparison' | 'none';
  title: string;
  xAxisKey?: string;
  data: Array<{
    label: string;
    value: number;
    secondaryValue?: number;
    count?: number;
    percentage?: number;
    color?: string;
  }>;
}

export interface SmartReportResult {
  query: string;
  structuredQuery?: StructuredQuery;
  answer: string;
  shortSummary: string;
  bulletPoints?: string[];
  totalAmount: number;
  transactionCount: number;
  averageAmount?: number;
  incomeTotal?: number;
  expenseTotal?: number;
  netCashFlow?: number;
  matchedTransactionIds: string[];
  categoryBreakdown?: Array<{ name: string; amount: number; count: number; percentage: number; color?: string }>;
  bankBreakdown?: Array<{ name: string; amount: number; count: number; percentage: number; color?: string }>;
  projectBreakdown?: Array<{ name: string; amount: number; count: number; percentage: number }>;
  tagBreakdown?: Array<{ name: string; amount: number; count: number }>;
  timeTrend?: Array<{ label: string; amount: number; count: number }>;
  comparisonData?: SmartReportComparison;
  projectDetail?: SmartReportProjectDetail;
  chartConfig?: SmartReportChartConfig;
  chartTitle?: string;
  chartData?: Array<{ label: string; value: number; secondaryValue?: number; color?: string }>;
  keyInsights?: string[];
  hasData?: boolean;
}

export interface FinancialStats {
  todayExpense: number;
  weekExpense: number;
  monthExpense: number;
  monthIncome: number;
  netCashFlow: number; // Income - Expense
  totalBalance: number; // مجموع موجودی تمامی بانک‌ها
  totalDebtsPayable: number; // بدهی‌های باز به دیگران
  totalReceivables: number; // طلب‌های باز از دیگران
  netWorth: number; // دارایی خالص
  financialHealthScore: number; // امتیاز سلامت مالی ۰ تا ۱۰۰
  healthScore?: FinancialHealthScore;
  budgetAdherenceRate: number; // درصد پایبندی به بودجه
  topCategory: { name: string; amount: number; percentage: number } | null;
  topBank: { name: string; amount: number; percentage: number } | null;
  topProject?: { name: string; amount: number; count: number } | null;
  transactionCount: number;
}

export interface TransactionFilter {
  search: string;
  bankId: string;
  categoryId: string;
  tag: string;
  project?: string;
  personName?: string;
  type: 'all' | 'expense' | 'income' | 'transfer' | 'debt_payment' | 'debt_receivable';
  startDate: string;
  endDate: string;
  minAmount?: number;
  maxAmount?: number;
  sortBy: 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';
}

export interface FinancialInsight {
  title: string;
  description: string;
  type: 'warning' | 'tip' | 'positive';
}

export type DashboardWidgetId =
  | 'kpi_cards'
  | 'quick_actions'
  | 'ai_assistant'
  | 'bank_overview'
  | 'budget_overview'
  | 'health_breakdown'
  | 'recent_transactions'
  | 'spending_chart'
  | 'ai_insights';

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  title: string;
  description: string;
  enabled: boolean;
  order: number;
}

export interface BankFlowSummary {
  bankId: string;
  bankName: string;
  balance: number;
  inflowMonth: number;
  outflowMonth: number;
  netMonth: number;
  percentageOfTotal: number;
  transactionCount: number;
}

export type AuditAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'RESTORE' | 'IMPORT' | 'RESET';
export type AuditEntityType = 'transaction' | 'bank' | 'debt' | 'budget' | 'recurring' | 'category' | 'tag' | 'system';

export interface AuditLog {
  id: string;
  userId?: string;
  entityType: AuditEntityType;
  entityId: string;
  action: AuditAction;
  title: string;
  details?: string;
  previousData?: any;
  newData?: any;
  timestamp: string; // ISO date
  clientInfo?: string;
}

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  confidence: number; // 0 - 100
  matchedTransaction?: Transaction;
  reason?: string;
}

export interface OfflineQueueItem {
  id: string;
  entityType: AuditEntityType;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'RESTORE';
  data: any;
  queuedAt: string;
  retryCount: number;
}

export interface SystemBackupData {
  version: string;
  schemaVersion: number;
  exportedAt: string;
  app: 'حسابیار';
  metadata: {
    totalTransactions: number;
    totalBanks: number;
    totalDebts: number;
    totalBudgets: number;
    netWorth: number;
    totalBalance: number;
  };
  transactions: Transaction[];
  banks: Bank[];
  debts: Debt[];
  budgets: Budget[];
  recurring: RecurringTransaction[];
  categories: Category[];
  tags: Tag[];
  auditLogs?: AuditLog[];
}

export interface ImportPreviewRow {
  index: number;
  isValid: boolean;
  errors: string[];
  isDuplicate: boolean;
  duplicateReason?: string;
  transaction: Omit<Transaction, 'id' | 'createdAt'>;
}

export interface TestingScenarioResult {
  id: string;
  title: string;
  category: 'core_accounting' | 'safety_audit' | 'integrity' | 'offline_sync' | 'backup_import' | 'calculations';
  status: 'passed' | 'failed' | 'pending' | 'running';
  message: string;
  durationMs?: number;
  details?: string;
}

// ==================== PHASE 7: BETA LAUNCH & ONBOARDING TYPES ====================

export const APP_VERSION = '1.0.0 Release Candidate';
export const CURRENT_SCHEMA_VERSION = '1.0.0';

export type FeedbackType = 'bug' | 'voice' | 'ux' | 'performance' | 'feature' | 'general';
export type BugSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface BetaFeedback {
  id: string;
  type: FeedbackType;
  title: string;
  message: string;
  severity?: BugSeverity;
  currentPage: string;
  appVersion: string;
  timestamp: string; // ISO date
  contactInfo?: string;
  status?: 'submitted' | 'reviewed' | 'in_progress' | 'resolved';
  systemLog?: string;
  isAddressedInRC?: boolean;
}

export interface UserProject {
  id: string;
  name: string;
  description?: string;
  color?: string;
  createdAt: string;
}

export interface UserProfile {
  name: string;
  currency: 'تومان' | 'ریال';
  hasCompletedOnboarding: boolean;
  onboardingStep?: number;
  projects: UserProject[];
  largeAmountThreshold?: number; // آستانه هشدار مبالغ بزرگ به تومان (مثلاً ۲۰,۰۰۰,۰۰۰ تومان)
  appVersion: string;
  schemaVersion?: string;
  lastActiveDate?: string;
}

export interface ProductionChecklistItem {
  id: string;
  category:
    | 'build'
    | 'env'
    | 'auth'
    | 'voice'
    | 'gemini'
    | 'firestore'
    | 'security'
    | 'offline'
    | 'pwa'
    | 'service_worker'
    | 'financial_tests'
    | 'mobile_ux'
    | 'desktop_ux'
    | 'error_handling'
    | 'backup'
    | 'restore'
    | 'export'
    | 'import';
  title: string;
  description: string;
  status: 'passed' | 'warning' | 'failed' | 'checking';
  verifiedAt?: string;
  details?: string;
}

