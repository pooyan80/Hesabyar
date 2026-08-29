import {
  Transaction,
  Bank,
  Category,
  StructuredQuery,
  StructuredDateRange,
  SmartReportComparison,
  SmartReportProjectDetail,
  SmartReportChartConfig,
} from '../types';
import { getPersianDate, toPersianDigits } from '../utils/persian';

/**
 * Persian Month to approximate Gregorian date range conversion
 * (Based on typical Jalali calendar offsets for current/recent years)
 */
const JALALI_MONTH_OFFSETS: Record<string, { startMonth: number; startDay: number; endMonth: number; endDay: number }> = {
  فروردین: { startMonth: 2, startDay: 20, endMonth: 3, endDay: 19 }, // Mar 20 - Apr 19
  اردیبهشت: { startMonth: 3, startDay: 20, endMonth: 4, endDay: 20 }, // Apr 20 - May 20
  خرداد: { startMonth: 4, startDay: 21, endMonth: 5, endDay: 20 }, // May 21 - Jun 20
  تیر: { startMonth: 5, startDay: 21, endMonth: 6, endDay: 21 }, // Jun 21 - Jul 21
  مرداد: { startMonth: 6, startDay: 22, endMonth: 7, endDay: 21 }, // Jul 22 - Aug 21
  شهریور: { startMonth: 7, startDay: 22, endMonth: 8, endDay: 21 }, // Aug 22 - Sep 21
  مهر: { startMonth: 8, startDay: 22, endMonth: 9, endDay: 21 }, // Sep 22 - Oct 21
  آبان: { startMonth: 9, startDay: 22, endMonth: 10, endDay: 20 }, // Oct 22 - Nov 20
  آذر: { startMonth: 10, startDay: 21, endMonth: 11, endDay: 20 }, // Nov 21 - Dec 20
  دی: { startMonth: 11, startDay: 21, endMonth: 0, endDay: 19 }, // Dec 21 - Jan 19
  بهمن: { startMonth: 0, startDay: 20, endMonth: 1, endDay: 18 }, // Jan 20 - Feb 18
  اسفند: { startMonth: 1, startDay: 19, endMonth: 2, endDay: 19 }, // Feb 19 - Mar 19
};

export interface ResolvedDateFilter {
  startDate: Date | null;
  endDate: Date | null;
  comparisonStartDate?: Date | null;
  comparisonEndDate?: Date | null;
  label: string;
  comparisonLabel?: string;
}

/**
 * Resolves natural or structured date queries into exact JS Date bounds
 */
export function resolveDateFilter(range?: StructuredDateRange, now: Date = new Date()): ResolvedDateFilter {
  if (!range || range.type === 'all') {
    return { startDate: null, endDate: null, label: 'کل بازه زمانی' };
  }

  const currentYear = now.getFullYear();

  // Helper to get start/end of a given day
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
  const endOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);

  switch (range.type) {
    case 'today': {
      return {
        startDate: startOfDay(now),
        endDate: endOfDay(now),
        comparisonStartDate: startOfDay(new Date(now.getTime() - 24 * 3600 * 1000)),
        comparisonEndDate: endOfDay(new Date(now.getTime() - 24 * 3600 * 1000)),
        label: 'امروز',
        comparisonLabel: 'دیروز',
      };
    }

    case 'yesterday': {
      const y = new Date(now.getTime() - 24 * 3600 * 1000);
      return {
        startDate: startOfDay(y),
        endDate: endOfDay(y),
        label: 'دیروز',
      };
    }

    case 'this_week': {
      const start = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
      const prevStart = new Date(now.getTime() - 14 * 24 * 3600 * 1000);
      return {
        startDate: startOfDay(start),
        endDate: endOfDay(now),
        comparisonStartDate: startOfDay(prevStart),
        comparisonEndDate: endOfDay(start),
        label: '۷ روز گذشته / این هفته',
        comparisonLabel: 'هفته قبل',
      };
    }

    case 'last_week': {
      const end = new Date(now.getTime() - 7 * 24 * 3600 * 1000);
      const start = new Date(now.getTime() - 14 * 24 * 3600 * 1000);
      return {
        startDate: startOfDay(start),
        endDate: endOfDay(end),
        label: 'هفته گذشته',
      };
    }

    case 'this_month': {
      const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return {
        startDate: start,
        endDate: endOfDay(now),
        comparisonStartDate: lastMonthStart,
        comparisonEndDate: lastMonthEnd,
        label: 'ماه جاری (۳۰ روز اخیر)',
        comparisonLabel: 'ماه قبل',
      };
    }

    case 'last_month': {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      return {
        startDate: start,
        endDate: end,
        label: 'ماه گذشته',
      };
    }

    case 'last_3_months': {
      const start = new Date(now.getTime() - 90 * 24 * 3600 * 1000);
      return {
        startDate: startOfDay(start),
        endDate: endOfDay(now),
        label: '۳ ماه گذشته',
      };
    }

    case 'last_6_months': {
      const start = new Date(now.getTime() - 180 * 24 * 3600 * 1000);
      return {
        startDate: startOfDay(start),
        endDate: endOfDay(now),
        label: '۶ ماه گذشته',
      };
    }

    case 'this_year':
    case 'year_to_date': {
      // Approximate 1 Farvardin as March 20
      const start = new Date(currentYear, 2, 20, 0, 0, 0, 0);
      return {
        startDate: start,
        endDate: endOfDay(now),
        label: 'سال جاری (از اول فروردین تا کنون)',
      };
    }

    case 'last_year': {
      const start = new Date(currentYear - 1, 2, 20, 0, 0, 0, 0);
      const end = new Date(currentYear, 2, 19, 23, 59, 59, 999);
      return {
        startDate: start,
        endDate: end,
        label: 'سال گذشته',
      };
    }

    case 'persian_month': {
      const mName = range.persianMonth || '';
      const matched = Object.keys(JALALI_MONTH_OFFSETS).find((k) => mName.includes(k));
      if (matched && JALALI_MONTH_OFFSETS[matched]) {
        const conf = JALALI_MONTH_OFFSETS[matched];
        const start = new Date(currentYear, conf.startMonth, conf.startDay, 0, 0, 0, 0);
        const end = new Date(currentYear, conf.endMonth, conf.endDay, 23, 59, 59, 999);
        return {
          startDate: start,
          endDate: end,
          label: `ماه ${matched}`,
        };
      }
      return { startDate: null, endDate: null, label: `ماه ${mName || 'نامشخص'}` };
    }

    case 'persian_season': {
      const sName = range.persianSeason || '';
      if (sName.includes('بهار')) {
        return {
          startDate: new Date(currentYear, 2, 20, 0, 0, 0),
          endDate: new Date(currentYear, 5, 20, 23, 59, 59),
          label: 'فصل بهار',
        };
      }
      if (sName.includes('تابستان')) {
        return {
          startDate: new Date(currentYear, 5, 21, 0, 0, 0),
          endDate: new Date(currentYear, 8, 21, 23, 59, 59),
          label: 'فصل تابستان',
        };
      }
      if (sName.includes('پاییز')) {
        return {
          startDate: new Date(currentYear, 8, 22, 0, 0, 0),
          endDate: new Date(currentYear, 11, 20, 23, 59, 59),
          label: 'فصل پاییز',
        };
      }
      if (sName.includes('زمستان')) {
        return {
          startDate: new Date(currentYear, 11, 21, 0, 0, 0),
          endDate: new Date(currentYear + 1, 2, 19, 23, 59, 59),
          label: 'فصل زمستان',
        };
      }
      return { startDate: null, endDate: null, label: sName };
    }

    case 'custom': {
      const s = range.startDate ? new Date(range.startDate) : null;
      const e = range.endDate ? new Date(range.endDate) : null;
      return {
        startDate: s ? startOfDay(s) : null,
        endDate: e ? endOfDay(e) : null,
        label: range.label || 'بازه انتخابی',
      };
    }

    default:
      return { startDate: null, endDate: null, label: 'کل بازه زمانی' };
  }
}

export interface DeterministicQueryResult {
  matchedTransactions: Transaction[];
  totalAmount: number;
  transactionCount: number;
  averageAmount: number;
  incomeTotal: number;
  expenseTotal: number;
  netCashFlow: number;
  maxTransaction: Transaction | null;
  minTransaction: Transaction | null;
  categoryBreakdown: Array<{ name: string; amount: number; count: number; percentage: number; color?: string }>;
  bankBreakdown: Array<{ name: string; amount: number; count: number; percentage: number; color?: string }>;
  projectBreakdown: Array<{ name: string; amount: number; count: number; percentage: number }>;
  tagBreakdown: Array<{ name: string; amount: number; count: number }>;
  timeTrend: Array<{ label: string; amount: number; count: number }>;
  comparisonData?: SmartReportComparison;
  projectDetail?: SmartReportProjectDetail;
  chartConfig?: SmartReportChartConfig;
  dateFilterLabel: string;
  hasData: boolean;
}

/**
 * Deterministic Financial Query Execution Engine
 * Pure math & aggregation on real transactions - NEVER guesses numbers
 */
export function executeStructuredQuery(
  query: StructuredQuery,
  allTransactions: Transaction[],
  banks: Bank[],
  categories: Category[]
): DeterministicQueryResult {
  const dateFilter = resolveDateFilter(query.dateRange);

  // 1. Filter Transactions by Date, Type, Bank, Project, Category, Tag, Keyword, Amount
  const filtered = allTransactions.filter((tx) => {
    const txTime = new Date(tx.date || tx.createdAt).getTime();

    // Date Bounds
    if (dateFilter.startDate && txTime < dateFilter.startDate.getTime()) return false;
    if (dateFilter.endDate && txTime > dateFilter.endDate.getTime()) return false;

    // Transaction Type
    if (query.transactionType && query.transactionType !== 'all') {
      if (tx.type !== query.transactionType) return false;
    }

    // Bank
    if (query.bank && query.bank.trim()) {
      const qb = query.bank.toLowerCase().trim();
      const bName = (tx.bankName || '').toLowerCase();
      const bId = (tx.bankId || '').toLowerCase();
      if (!bName.includes(qb) && !bId.includes(qb) && !qb.includes(bName)) {
        return false;
      }
    }

    // Category
    if (query.category && query.category.trim()) {
      const qc = query.category.toLowerCase().trim();
      const cName = (tx.categoryName || '').toLowerCase();
      const cId = (tx.categoryId || '').toLowerCase();
      if (!cName.includes(qc) && !cId.includes(qc) && !qc.includes(cName)) {
        return false;
      }
    }

    // Project
    if (query.project && query.project.trim()) {
      const qp = query.project.toLowerCase().trim();
      const pName = (tx.project || '').toLowerCase();
      const desc = (tx.description || '').toLowerCase();
      const tags = (tx.tags || []).map((t) => t.toLowerCase());
      if (!pName.includes(qp) && !desc.includes(qp) && !tags.some((t) => t.includes(qp))) {
        return false;
      }
    }

    // Tag
    if (query.tag && query.tag.trim()) {
      const qt = query.tag.toLowerCase().trim().replace(/^#/, '');
      const tags = (tx.tags || []).map((t) => t.toLowerCase());
      if (!tags.some((t) => t.includes(qt))) {
        return false;
      }
    }

    // Merchant
    if (query.merchant && query.merchant.trim()) {
      const qm = query.merchant.toLowerCase().trim();
      const mName = (tx.merchant || '').toLowerCase();
      const desc = (tx.description || '').toLowerCase();
      if (!mName.includes(qm) && !desc.includes(qm)) {
        return false;
      }
    }

    // Min Amount
    if (query.minAmount !== undefined && query.minAmount > 0) {
      if (tx.amount < query.minAmount) return false;
    }

    // Max Amount
    if (query.maxAmount !== undefined && query.maxAmount > 0) {
      if (tx.amount > query.maxAmount) return false;
    }

    // Search Keyword (semantic/substring across description, merchant, project, tags, bank, cat)
    if (query.searchKeyword && query.searchKeyword.trim()) {
      const kw = query.searchKeyword.toLowerCase().trim();
      const inDesc = (tx.description || '').toLowerCase().includes(kw);
      const inProj = (tx.project || '').toLowerCase().includes(kw);
      const inMerch = (tx.merchant || '').toLowerCase().includes(kw);
      const inBank = (tx.bankName || '').toLowerCase().includes(kw);
      const inCat = (tx.categoryName || '').toLowerCase().includes(kw);
      const inTags = (tx.tags || []).some((t) => t.toLowerCase().includes(kw));
      if (!inDesc && !inProj && !inMerch && !inBank && !inCat && !inTags) {
        return false;
      }
    }

    return true;
  });

  // Sorting
  filtered.sort((a, b) => {
    if (query.sortBy === 'amount_desc') return b.amount - a.amount;
    if (query.sortBy === 'amount_asc') return a.amount - b.amount;
    if (query.sortBy === 'date_asc') {
      return new Date(a.date || a.createdAt).getTime() - new Date(b.date || b.createdAt).getTime();
    }
    return new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime();
  });

  const hasData = filtered.length > 0;
  const transactionCount = filtered.length;

  let totalAmount = 0;
  let incomeTotal = 0;
  let expenseTotal = 0;
  let maxTransaction: Transaction | null = null;
  let minTransaction: Transaction | null = null;

  const catMap = new Map<string, { amount: number; count: number }>();
  const bankMap = new Map<string, { amount: number; count: number }>();
  const projMap = new Map<string, { amount: number; count: number }>();
  const tagMap = new Map<string, { amount: number; count: number }>();
  const timeMap = new Map<string, { amount: number; count: number }>();

  filtered.forEach((tx) => {
    totalAmount += tx.amount;
    if (tx.type === 'income') {
      incomeTotal += tx.amount;
    } else {
      expenseTotal += tx.amount;
    }

    if (!maxTransaction || tx.amount > maxTransaction.amount) {
      maxTransaction = tx;
    }
    if (!minTransaction || tx.amount < minTransaction.amount) {
      minTransaction = tx;
    }

    // Category breakdown
    const cName = tx.categoryName || 'سایر';
    const cVal = catMap.get(cName) || { amount: 0, count: 0 };
    cVal.amount += tx.amount;
    cVal.count += 1;
    catMap.set(cName, cVal);

    // Bank breakdown
    const bName = tx.bankName || 'تعیین نشده';
    const bVal = bankMap.get(bName) || { amount: 0, count: 0 };
    bVal.amount += tx.amount;
    bVal.count += 1;
    bankMap.set(bName, bVal);

    // Project breakdown
    if (tx.project && tx.project.trim()) {
      const pName = tx.project.trim();
      const pVal = projMap.get(pName) || { amount: 0, count: 0 };
      pVal.amount += tx.amount;
      pVal.count += 1;
      projMap.set(pName, pVal);
    }

    // Tag breakdown
    (tx.tags || []).forEach((tag) => {
      const tName = tag.trim();
      if (tName) {
        const tVal = tagMap.get(tName) || { amount: 0, count: 0 };
        tVal.amount += tx.amount;
        tVal.count += 1;
        tagMap.set(tName, tVal);
      }
    });

    // Time Trend
    const { formatted: dayPersian } = getPersianDate(tx.date || tx.createdAt);
    const dayKey = dayPersian.split(' ')[0] + ' ' + dayPersian.split(' ')[1]; // e.g. "۷ شهریور"
    const tVal = timeMap.get(dayKey) || { amount: 0, count: 0 };
    tVal.amount += tx.amount;
    tVal.count += 1;
    timeMap.set(dayKey, tVal);
  });

  const averageAmount = transactionCount > 0 ? Math.round(totalAmount / transactionCount) : 0;
  const netCashFlow = incomeTotal - expenseTotal;

  // Form Category Breakdown Array
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([name, data]) => {
      const foundCat = categories.find((c) => c.name === name);
      return {
        name,
        amount: data.amount,
        count: data.count,
        percentage: totalAmount > 0 ? Math.round((data.amount / totalAmount) * 100) : 0,
        color: foundCat?.color || '#8b5cf6',
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // Form Bank Breakdown Array
  const bankBreakdown = Array.from(bankMap.entries())
    .map(([name, data]) => {
      const foundBank = banks.find((b) => b.name === name);
      return {
        name,
        amount: data.amount,
        count: data.count,
        percentage: totalAmount > 0 ? Math.round((data.amount / totalAmount) * 100) : 0,
        color: foundBank?.accentColor || '#3b82f6',
      };
    })
    .sort((a, b) => b.amount - a.amount);

  // Form Project Breakdown Array
  const projectBreakdown = Array.from(projMap.entries())
    .map(([name, data]) => ({
      name,
      amount: data.amount,
      count: data.count,
      percentage: totalAmount > 0 ? Math.round((data.amount / totalAmount) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Form Tag Breakdown Array
  const tagBreakdown = Array.from(tagMap.entries())
    .map(([name, data]) => ({
      name,
      amount: data.amount,
      count: data.count,
    }))
    .sort((a, b) => b.amount - a.amount);

  // Form Time Trend Array
  const timeTrend = Array.from(timeMap.entries()).map(([label, data]) => ({
    label,
    amount: data.amount,
    count: data.count,
  }));

  // 2. Compute Comparison Data (if comparison requested or period bounds available)
  let comparisonData: SmartReportComparison | undefined = undefined;
  if (dateFilter.comparisonStartDate && dateFilter.comparisonEndDate) {
    const prevTxs = allTransactions.filter((tx) => {
      const txTime = new Date(tx.date || tx.createdAt).getTime();
      if (txTime < dateFilter.comparisonStartDate!.getTime()) return false;
      if (txTime > dateFilter.comparisonEndDate!.getTime()) return false;
      if (query.project && !tx.project?.includes(query.project) && !tx.description?.includes(query.project)) return false;
      if (query.category && !tx.categoryName?.includes(query.category)) return false;
      if (query.bank && !tx.bankName?.includes(query.bank)) return false;
      return tx.type === (query.transactionType || 'expense');
    });

    const prevTotal = prevTxs.reduce((sum, t) => sum + t.amount, 0);
    const diff = totalAmount - prevTotal;
    const pctChange = prevTotal > 0 ? Math.round((diff / prevTotal) * 100) : totalAmount > 0 ? 100 : 0;

    comparisonData = {
      currentPeriodLabel: dateFilter.label,
      previousPeriodLabel: dateFilter.comparisonLabel || 'بازه قبلی',
      currentPeriodTotal: totalAmount,
      previousPeriodTotal: prevTotal,
      difference: diff,
      percentageChange: Math.abs(pctChange),
      changeDirection: diff > 0 ? 'increase' : diff < 0 ? 'decrease' : 'unchanged',
    };
  }

  // 3. Compute Project Deep-Dive Report (Section 6 of requirements)
  let projectDetail: SmartReportProjectDetail | undefined = undefined;
  const targetProject = query.project || (projectBreakdown.length > 0 ? projectBreakdown[0].name : undefined);

  if (targetProject) {
    const projectTxs = allTransactions.filter(
      (tx) =>
        (tx.project && tx.project.toLowerCase().includes(targetProject.toLowerCase())) ||
        tx.description.toLowerCase().includes(targetProject.toLowerCase())
    );

    if (projectTxs.length > 0) {
      const projTotal = projectTxs.reduce((sum, t) => sum + (t.type === 'expense' ? t.amount : 0), 0);
      const pCatMap = new Map<string, number>();
      const pBankMap = new Map<string, number>();
      let highestP: Transaction = projectTxs[0];

      const now = new Date();
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).getTime();

      let currentMonthCost = 0;
      let lastMonthCost = 0;

      projectTxs.forEach((t) => {
        if (t.type === 'expense') {
          pCatMap.set(t.categoryName, (pCatMap.get(t.categoryName) || 0) + t.amount);
          pBankMap.set(t.bankName, (pBankMap.get(t.bankName) || 0) + t.amount);

          if (t.amount > highestP.amount) {
            highestP = t;
          }

          const tTime = new Date(t.date || t.createdAt).getTime();
          if (tTime >= currentMonthStart) currentMonthCost += t.amount;
          if (tTime >= lastMonthStart && tTime <= lastMonthEnd) lastMonthCost += t.amount;
        }
      });

      let topPCat: { name: string; amount: number; percentage: number } | undefined = undefined;
      let maxCatAmt = 0;
      pCatMap.forEach((amt, name) => {
        if (amt > maxCatAmt) {
          maxCatAmt = amt;
          topPCat = { name, amount: amt, percentage: projTotal > 0 ? Math.round((amt / projTotal) * 100) : 0 };
        }
      });

      let topPBank: { name: string; amount: number; percentage: number } | undefined = undefined;
      let maxBankAmt = 0;
      pBankMap.forEach((amt, name) => {
        if (amt > maxBankAmt) {
          maxBankAmt = amt;
          topPBank = { name, amount: amt, percentage: projTotal > 0 ? Math.round((amt / projTotal) * 100) : 0 };
        }
      });

      const momChange = lastMonthCost > 0 ? Math.round(((currentMonthCost - lastMonthCost) / lastMonthCost) * 100) : 0;

      projectDetail = {
        projectName: targetProject,
        totalCost: projTotal,
        transactionCount: projectTxs.length,
        topCategory: topPCat,
        highestPayment: {
          description: highestP.description,
          amount: highestP.amount,
          bankName: highestP.bankName,
          date: highestP.date,
        },
        topBank: topPBank,
        currentMonthCost,
        lastMonthCost,
        monthOverMonthChange: momChange,
      };
    }
  }

  // 4. Determine Best Chart Representation (Section 8)
  let chartConfig: SmartReportChartConfig | undefined = undefined;

  if (query.intent === 'time_comparison' && comparisonData) {
    chartConfig = {
      type: 'comparison',
      title: `مقایسه ${comparisonData.currentPeriodLabel} با ${comparisonData.previousPeriodLabel}`,
      data: [
        { label: comparisonData.previousPeriodLabel, value: comparisonData.previousPeriodTotal, color: '#94a3b8' },
        { label: comparisonData.currentPeriodLabel, value: comparisonData.currentPeriodTotal, color: '#10b981' },
      ],
    };
  } else if (query.intent === 'category_breakdown' || (categoryBreakdown.length > 1 && !query.project)) {
    chartConfig = {
      type: 'pie',
      title: `تفکیک هزینه‌ها بر اساس دسته‌بندی (${dateFilter.label})`,
      data: categoryBreakdown.slice(0, 6).map((c) => ({
        label: c.name,
        value: c.amount,
        percentage: c.percentage,
        color: c.color,
      })),
    };
  } else if (query.intent === 'bank_breakdown' || bankBreakdown.length > 1) {
    chartConfig = {
      type: 'bar',
      title: `هزینه‌ها بر اساس حساب‌های بانکی (${dateFilter.label})`,
      data: bankBreakdown.map((b) => ({
        label: b.name,
        value: b.amount,
        percentage: b.percentage,
        color: b.color,
      })),
    };
  } else if (query.intent === 'project_breakdown' || (projectBreakdown.length > 1 && !query.category)) {
    chartConfig = {
      type: 'bar',
      title: 'مجموع هزینه‌های تفکیکی پروژه‌ها',
      data: projectBreakdown.map((p) => ({
        label: p.name,
        value: p.amount,
        percentage: p.percentage,
        color: '#06b6d4',
      })),
    };
  } else if (timeTrend.length > 1) {
    chartConfig = {
      type: 'line',
      title: `روند هزینه‌ها (${dateFilter.label})`,
      data: timeTrend.map((t) => ({
        label: t.label,
        value: t.amount,
        color: '#10b981',
      })),
    };
  }

  return {
    matchedTransactions: filtered,
    totalAmount,
    transactionCount,
    averageAmount,
    incomeTotal,
    expenseTotal,
    netCashFlow,
    maxTransaction,
    minTransaction,
    categoryBreakdown,
    bankBreakdown,
    projectBreakdown,
    tagBreakdown,
    timeTrend,
    comparisonData,
    projectDetail,
    chartConfig,
    dateFilterLabel: dateFilter.label,
    hasData,
  };
}
