import React, { useState, useEffect } from 'react';
import {
  Mic,
  TrendingDown,
  TrendingUp,
  CreditCard,
  Building2,
  Calendar,
  Sparkles,
  ArrowUpRight,
  ArrowDownLeft,
  ChevronLeft,
  Wallet,
  Tag as TagIcon,
  Plus,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  X,
  HandCoins,
  Target,
  Repeat,
  ShieldCheck,
  Activity,
  SlidersHorizontal,
  ArrowLeftRight,
  Send,
  Volume2,
  VolumeX,
  Info,
  Layers,
  Flame,
  PieChart as PieIcon,
  Clock,
  RotateCw
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import {
  FinancialStats,
  Transaction,
  Bank,
  Category,
  SmartAlert,
  DashboardWidgetConfig,
  BankFlowSummary,
  FinancialInsight,
  TransactionType,
} from '../types';
import { storageService, DEFAULT_DASHBOARD_WIDGETS } from '../services/storage';
import { speechService } from '../services/speech';
import {
  formatToman,
  formatCompactToman,
  toPersianDigits,
  getRelativePersianTime,
  getPersianDate,
} from '../utils/persian';
import { DashboardCustomizationModal } from './DashboardCustomizationModal';
import { FinancialHealthModal } from './FinancialHealthModal';
import { TransferModal } from './TransferModal';

interface DashboardViewProps {
  stats: FinancialStats;
  transactions: Transaction[];
  banks: Bank[];
  categories: Category[];
  onOpenVoice: () => void;
  onOpenSmartQuery: () => void;
  onSelectTransaction: (tx: Transaction) => void;
  onNavigateToTab: (tab: string) => void;
  onOpenManualModal: (type?: TransactionType, bankId?: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  stats,
  transactions,
  banks,
  categories,
  onOpenVoice,
  onOpenSmartQuery,
  onSelectTransaction,
  onNavigateToTab,
  onOpenManualModal,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Modal states
  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState(false);
  const [isHealthModalOpen, setIsHealthModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferDefaultBankId, setTransferDefaultBankId] = useState<string | undefined>(undefined);

  // Widget configurations
  const [widgetConfigs, setWidgetConfigs] = useState<DashboardWidgetConfig[]>(() =>
    storageService.getDashboardWidgetConfigs()
  );

  // Bank flow data & AI insights
  const [bankSummaries, setBankSummaries] = useState<BankFlowSummary[]>(() =>
    storageService.getBankFlowSummaries()
  );
  const [aiInsights, setAiInsights] = useState<FinancialInsight[]>(() =>
    storageService.getAiFinancialInsights()
  );
  const [alerts, setAlerts] = useState<SmartAlert[]>(() => storageService.getSmartAlerts());

  // Recent transactions filter tab
  const [txFilterType, setTxFilterType] = useState<'all' | 'expense' | 'income' | 'transfer' | 'debt'>('all');

  // AI Assistant in Dashboard state
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [isAiListening, setIsAiListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Sync data when stats or transactions update
  useEffect(() => {
    setBankSummaries(storageService.getBankFlowSummaries());
    setAiInsights(storageService.getAiFinancialInsights());
    setAlerts(storageService.getSmartAlerts());
  }, [stats, transactions, banks]);

  const handleDismissAlert = (id: string) => {
    storageService.dismissAlert(id);
    setAlerts(storageService.getSmartAlerts());
  };

  const handleSaveWidgetConfigs = (newConfigs: DashboardWidgetConfig[]) => {
    setWidgetConfigs(newConfigs);
    storageService.saveDashboardWidgetConfigs(newConfigs);
  };

  // Open transfer modal with optional default bank
  const handleOpenTransfer = (bankId?: string) => {
    setTransferDefaultBankId(bankId);
    setIsTransferModalOpen(true);
  };

  // Handle AI Assistant Quick Questions
  const handleAskAssistant = async (queryText: string) => {
    if (!queryText.trim()) return;
    setIsAiThinking(true);
    setAiAnswer(null);

    try {
      const response = await fetch('/api/gemini/smart-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: queryText,
          stats,
          transactions: transactions.slice(0, 30),
          banks,
          categories,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setAiAnswer(data.answer || 'پاسخ هوشمند دریافت شد.');
      } else {
        // Fallback deterministic response
        generateFallbackAnswer(queryText);
      }
    } catch (e) {
      generateFallbackAnswer(queryText);
    } finally {
      setIsAiThinking(false);
    }
  };

  const generateFallbackAnswer = (q: string) => {
    const lower = q.toLowerCase();
    if (lower.includes('وضعیت') || lower.includes('سلامت') || lower.includes('چطوره')) {
      setAiAnswer(
        `مجموع موجودی نقد شما ${formatToman(stats.totalBalance)} و ارزش خالص شما ${formatToman(
          stats.netWorth
        )} است. تراز جریان نقدی ماه ${
          stats.netCashFlow >= 0 ? 'مثبت (' + formatToman(stats.netCashFlow) + ')' : 'منفی (' + formatToman(Math.abs(stats.netCashFlow)) + ')'
        } و امتیاز سلامت مالی شما ${toPersianDigits(stats.financialHealthScore)} از ۱۰۰ است.`
      );
    } else if (lower.includes('بدهی') || lower.includes('طلب')) {
      setAiAnswer(
        `کل بدهی‌های پرداختنی باز: ${formatToman(stats.totalDebtsPayable)} و کل مطالبات قابل دریافت: ${formatToman(
          stats.totalReceivables
        )} می‌باشد.`
      );
    } else if (lower.includes('هزینه') || lower.includes('خرج') || lower.includes('بیشترین')) {
      const topName = stats.topCategory?.name || 'خوراک';
      const topAmt = stats.topCategory?.amount || 0;
      setAiAnswer(
        `بیشترین مخارج ماه جاری در دسته «${topName}» با مبلغ ${formatToman(topAmt)} (${toPersianDigits(
          stats.topCategory?.percentage || 0
        )}٪ از کل هزینه‌ها) بوده است.`
      );
    } else {
      setAiAnswer(
        `بر اساس محاسبات موتور مالی حسابیار، جریان نقدی این ماه شما ${formatToman(
          stats.netCashFlow
        )} و موجودی در دسترس در تمام بانک‌ها ${formatToman(stats.totalBalance)} است.`
      );
    }
  };

  const handleToggleVoiceAssistant = () => {
    if (isAiListening) {
      speechService.stopListening();
      setIsAiListening(false);
    } else {
      setIsAiListening(true);
      speechService.listen({
        onResult: (text) => {
          setAiQuestion(text);
          setIsAiListening(false);
          if (text.trim().length > 3) {
            handleAskAssistant(text);
          }
        },
        onInterim: (text) => {
          setAiQuestion(text);
        },
        onError: () => {
          setIsAiListening(false);
        },
        onEnd: () => {
          setIsAiListening(false);
        },
      });
    }
  };

  const handleSpeakAnswer = (text: string) => {
    if (isSpeaking) {
      speechService.stopSpeaking();
      setIsSpeaking(false);
    } else {
      setIsSpeaking(true);
      speechService.speak(text, () => {
        setIsSpeaking(false);
      });
    }
  };

  // Compute 7-day timeline
  const now = new Date();
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now.getTime() - (6 - i) * 24 * 60 * 60 * 1000);
    const dayStr = d.toISOString().split('T')[0];
    const dayExpense = transactions
      .filter((t) => (t.type === 'expense' || t.type === 'debt_payment') && t.date.startsWith(dayStr))
      .reduce((sum, t) => sum + t.amount, 0);

    const { dayName } = getPersianDate(d);
    return {
      dayStr,
      label: dayName.replace('شنبه', 'ش'),
      fullLabel: dayName,
      amount: dayExpense,
    };
  });

  const maxDayAmount = Math.max(...last7Days.map((d) => d.amount), 500000);

  // Category Icon helper
  const getCategoryEmoji = (catName: string) => {
    if (catName.includes('خوراک') || catName.includes('کافه') || catName.includes('رستوران')) return '☕';
    if (catName.includes('ساختمان') || catName.includes('مصالح') || catName.includes('پروژه')) return '🏗️';
    if (catName.includes('خودرو') || catName.includes('بنزین') || catName.includes('حمل')) return '⛽';
    if (catName.includes('خرید') || catName.includes('فروشگاه') || catName.includes('پوشاک')) return '🛍️';
    if (catName.includes('قبوض') || catName.includes('خدمات') || catName.includes('اجاره')) return '📄';
    if (catName.includes('حقوق') || catName.includes('درآمد') || catName.includes('واریز')) return '💰';
    if (catName.includes('بدهی') || catName.includes('طلب')) return '🤝';
    if (catName.includes('انتقال') || catName.includes('بانکی')) return '⇄';
    return '💳';
  };

  // Filtered transactions for widget
  const filteredTransactions = transactions
    .filter((tx) => {
      if (txFilterType === 'all') return true;
      if (txFilterType === 'expense') return tx.type === 'expense';
      if (txFilterType === 'income') return tx.type === 'income';
      if (txFilterType === 'transfer') return tx.type === 'transfer';
      if (txFilterType === 'debt') return tx.type === 'debt_payment' || tx.type === 'debt_receivable';
      return true;
    })
    .slice(0, 5);

  // Critical budgets
  const budgetStatuses = storageService.getBudgetStatuses();
  const sortedBudgets = [...budgetStatuses].sort((a, b) => b.percentage - a.percentage);

  // Widget visibility helper
  const isWidgetActive = (id: string) => {
    const w = widgetConfigs.find((c) => c.id === id);
    return w ? w.enabled : true;
  };

  return (
    <div className="space-y-7 pb-24 animate-in fade-in duration-300">
      {/* Top Header Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-slate-200/60 dark:border-slate-800/60">
        <div>
          <div className="flex items-center gap-2">
            <h2 className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>
              مرکز فرماندهی مالی
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              زنده و متصل به Firestore
            </span>
          </div>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-0.5`}>
            نمای جامع تراز نقدینگی، جریان مالی، بدهی‌ها و پایش هوشمند حسابیار
          </p>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            onClick={() => setIsHealthModalOpen(true)}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
              isDark
                ? 'bg-slate-800/80 hover:bg-slate-700 text-indigo-400 border border-slate-700'
                : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200'
            }`}
            title="مشاهده شفافیت امتیاز سلامت مالی"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>سلامت مالی: {toPersianDigits(stats.financialHealthScore)}</span>
          </button>

          <button
            onClick={() => setIsCustomizeModalOpen(true)}
            className={`p-2 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all ${
              isDark
                ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700'
                : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 shadow-sm'
            }`}
            title="شخصی‌سازی چیدمان ویجت‌ها"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden md:inline">شخصی‌سازی</span>
          </button>
        </div>
      </div>

      {/* Smart Alerts Banner */}
      {alerts.length > 0 && (
        <div className="space-y-2.5">
          {alerts.slice(0, 3).map((alert) => (
            <div
              key={alert.id}
              className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs transition-all ${
                alert.type === 'danger'
                  ? isDark
                    ? 'bg-red-950/30 border-red-800/80 text-red-200'
                    : 'bg-red-50/90 border-red-200 text-red-800'
                  : alert.type === 'warning'
                  ? isDark
                    ? 'bg-amber-950/30 border-amber-800/80 text-amber-200'
                    : 'bg-amber-50/90 border-amber-200 text-amber-800'
                  : isDark
                  ? 'bg-blue-950/30 border-blue-800/80 text-blue-200'
                  : 'bg-blue-50/90 border-blue-200 text-blue-800'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {alert.type === 'danger' ? (
                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                )}
                <div>
                  <span className="font-bold ml-1.5">{alert.title}:</span>
                  <span>{alert.message}</span>
                </div>
              </div>
              <button
                onClick={() => handleDismissAlert(alert.id)}
                className="p-1 rounded-lg hover:bg-black/10 transition-colors"
                title="بستن اعلان"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. PRIMARY COMMAND CENTER INDICATORS (۴ شاخص کلیدی مالی) */}
      {/* ========================================================================= */}
      {isWidgetActive('kpi_cards') && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: مجموع دارایی (Total Liquid Assets) */}
          <div
            onClick={() => onNavigateToTab('banks')}
            className={`${
              isDark
                ? 'bg-slate-900/60 border-slate-800 hover:border-emerald-500/50 hover:bg-slate-800/50'
                : 'bg-white border-slate-200 hover:border-emerald-500/60 hover:shadow-md'
            } border p-5 rounded-3xl backdrop-blur-sm shadow-sm flex flex-col justify-between transition-all cursor-pointer group`}
          >
            <div>
              <div className="flex justify-between items-start mb-3">
                <span className="p-2.5 bg-emerald-500/10 text-emerald-500 rounded-2xl group-hover:scale-105 transition-transform">
                  <Wallet className="w-5 h-5" />
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                  {toPersianDigits(banks.length)} حساب فعال
                </span>
              </div>
              <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-xs font-semibold`}>
                مجموع دارایی نقد
              </p>
              <p className={`text-xl sm:text-2xl font-black ${isDark ? 'text-white' : 'text-slate-900'} mt-1 tracking-tight`}>
                {formatToman(stats.totalBalance)}
              </p>
            </div>
            <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
              <span className="text-slate-400">ارزش خالص (Net Worth):</span>
              <span className="font-bold text-emerald-500 font-mono">{formatCompactToman(stats.netWorth)}</span>
            </div>
          </div>

          {/* Card 2: جریان نقدی ماه (Monthly Net Cash Flow) */}
          <div
            onClick={() => onNavigateToTab('transactions')}
            className={`${
              isDark
                ? 'bg-slate-900/60 border-slate-800 hover:border-blue-500/50 hover:bg-slate-800/50'
                : 'bg-white border-slate-200 hover:border-blue-500/60 hover:shadow-md'
            } border p-5 rounded-3xl backdrop-blur-sm shadow-sm flex flex-col justify-between transition-all cursor-pointer group`}
          >
            <div>
              <div className="flex justify-between items-start mb-3">
                <span className={`p-2.5 rounded-2xl group-hover:scale-105 transition-transform ${
                  stats.netCashFlow >= 0 ? 'bg-blue-500/10 text-blue-500' : 'bg-rose-500/10 text-rose-500'
                }`}>
                  {stats.netCashFlow >= 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                </span>
                <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                  stats.netCashFlow >= 0
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                    : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                }`}>
                  {stats.netCashFlow >= 0 ? 'مازاد پس‌انداز' : 'کسری مخارج'}
                </span>
              </div>
              <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-xs font-semibold`}>
                جریان نقدی ماه جاری
              </p>
              <p className={`text-xl sm:text-2xl font-black mt-1 tracking-tight ${
                stats.netCashFlow >= 0 ? 'text-blue-500' : 'text-rose-500'
              }`}>
                {stats.netCashFlow >= 0 ? '+' : '-'}{formatToman(Math.abs(stats.netCashFlow))}
              </p>
            </div>
            <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>درآمد: <strong className="text-emerald-500">{formatCompactToman(stats.monthIncome)}</strong></span>
              <span>هزینه: <strong className="text-rose-500">{formatCompactToman(stats.monthExpense)}</strong></span>
            </div>
          </div>

          {/* Card 3: مجموع بدهی (Total Payable Debts) */}
          <div
            onClick={() => onNavigateToTab('debts')}
            className={`${
              isDark
                ? 'bg-slate-900/60 border-slate-800 hover:border-amber-500/50 hover:bg-slate-800/50'
                : 'bg-white border-slate-200 hover:border-amber-500/60 hover:shadow-md'
            } border p-5 rounded-3xl backdrop-blur-sm shadow-sm flex flex-col justify-between transition-all cursor-pointer group`}
          >
            <div>
              <div className="flex justify-between items-start mb-3">
                <span className="p-2.5 bg-amber-500/10 text-amber-500 rounded-2xl group-hover:scale-105 transition-transform">
                  <HandCoins className="w-5 h-5" />
                </span>
                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20">
                  تعهدات پرداخت
                </span>
              </div>
              <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-xs font-semibold`}>
                مجموع بدهی‌های باز
              </p>
              <p className={`text-xl sm:text-2xl font-black text-amber-500 mt-1 tracking-tight`}>
                {formatToman(stats.totalDebtsPayable)}
              </p>
            </div>
            <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>وضعیت:</span>
              <span className="font-bold text-slate-700 dark:text-slate-300">
                {stats.totalDebtsPayable > 0 ? 'نیاز به تسویه' : 'تسویه کامل'}
              </span>
            </div>
          </div>

          {/* Card 4: مجموع مطالبات (Total Receivables) */}
          <div
            onClick={() => onNavigateToTab('debts')}
            className={`${
              isDark
                ? 'bg-slate-900/60 border-slate-800 hover:border-indigo-500/50 hover:bg-slate-800/50'
                : 'bg-white border-slate-200 hover:border-indigo-500/60 hover:shadow-md'
            } border p-5 rounded-3xl backdrop-blur-sm shadow-sm flex flex-col justify-between transition-all cursor-pointer group`}
          >
            <div>
              <div className="flex justify-between items-start mb-3">
                <span className="p-2.5 bg-indigo-500/10 text-indigo-500 rounded-2xl group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/20">
                  طلب‌های معوق
                </span>
              </div>
              <p className={`${isDark ? 'text-slate-400' : 'text-slate-500'} text-xs font-semibold`}>
                مجموع مطالبات از دیگران
              </p>
              <p className={`text-xl sm:text-2xl font-black text-indigo-500 mt-1 tracking-tight`}>
                {formatToman(stats.totalReceivables)}
              </p>
            </div>
            <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
              <span>ورودی پیش‌بینی:</span>
              <span className="font-bold text-emerald-500">{formatCompactToman(stats.totalReceivables)}</span>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. QUICK ACTIONS BAR (عملیات سریع مالی) */}
      {/* ========================================================================= */}
      {isWidgetActive('quick_actions') && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* Action 1: Voice Recording */}
          <button
            onClick={onOpenVoice}
            className="p-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/20 flex items-center justify-between transition-all hover:scale-[1.02] group"
          >
            <div className="text-right">
              <span className="text-xs font-extrabold block">ثبت صوتی</span>
              <span className="text-[10px] text-emerald-100 opacity-90">با هوش مصنوعی</span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center group-hover:animate-pulse">
              <Mic className="w-4 h-4" />
            </div>
          </button>

          {/* Action 2: Manual Expense */}
          <button
            onClick={() => onOpenManualModal('expense')}
            className={`p-3.5 rounded-2xl border text-right transition-all hover:scale-[1.02] flex items-center justify-between ${
              isDark ? 'bg-slate-900/60 border-slate-800 hover:bg-slate-800' : 'bg-white border-slate-200 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <div>
              <span className="text-xs font-bold block text-rose-500">ثبت هزینه</span>
              <span className="text-[10px] text-slate-400">پرداخت یا خرید</span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </button>

          {/* Action 3: Manual Income */}
          <button
            onClick={() => onOpenManualModal('income')}
            className={`p-3.5 rounded-2xl border text-right transition-all hover:scale-[1.02] flex items-center justify-between ${
              isDark ? 'bg-slate-900/60 border-slate-800 hover:bg-slate-800' : 'bg-white border-slate-200 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <div>
              <span className="text-xs font-bold block text-emerald-500">ثبت درآمد</span>
              <span className="text-[10px] text-slate-400">حقوق و سود</span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </button>

          {/* Action 4: Transfer between accounts */}
          <button
            onClick={() => handleOpenTransfer()}
            className={`p-3.5 rounded-2xl border text-right transition-all hover:scale-[1.02] flex items-center justify-between ${
              isDark ? 'bg-slate-900/60 border-slate-800 hover:bg-slate-800' : 'bg-white border-slate-200 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <div>
              <span className="text-xs font-bold block text-blue-500">انتقال حساب</span>
              <span className="text-[10px] text-slate-400">جابجایی وجه</span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <ArrowLeftRight className="w-4 h-4" />
            </div>
          </button>

          {/* Action 5: Debt & Receivable */}
          <button
            onClick={() => onNavigateToTab('debts')}
            className={`p-3.5 rounded-2xl border text-right transition-all hover:scale-[1.02] flex items-center justify-between ${
              isDark ? 'bg-slate-900/60 border-slate-800 hover:bg-slate-800' : 'bg-white border-slate-200 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <div>
              <span className="text-xs font-bold block text-amber-500">بدهی و طلب</span>
              <span className="text-[10px] text-slate-400">قرض‌ها و چک‌ها</span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <HandCoins className="w-4 h-4" />
            </div>
          </button>

          {/* Action 6: Smart AI Report */}
          <button
            onClick={onOpenSmartQuery}
            className={`p-3.5 rounded-2xl border text-right transition-all hover:scale-[1.02] flex items-center justify-between ${
              isDark ? 'bg-slate-900/60 border-slate-800 hover:bg-slate-800' : 'bg-white border-slate-200 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <div>
              <span className="text-xs font-bold block text-indigo-500">تحلیل AI</span>
              <span className="text-[10px] text-slate-400">گزارش و پرسش</span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. AI FINANCIAL ASSISTANT (دستیار صوتی و متنی هوشمند مالی) */}
      {/* ========================================================================= */}
      {isWidgetActive('ai_assistant') && (
        <section
          className={`p-5 sm:p-6 rounded-3xl border ${
            isDark
              ? 'bg-gradient-to-br from-slate-900 via-slate-900/90 to-indigo-950/30 border-indigo-900/30'
              : 'bg-gradient-to-br from-indigo-50/70 via-white to-slate-50 border-indigo-100 shadow-sm'
          } space-y-4`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`font-bold text-sm sm:text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  دستیار صوتی و متنی هوشمند حسابیار
                </h3>
                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  تحلیل لحظه‌ای حساب‌ها، مخارج، بدهی‌ها و پیش‌بینی مالی به زبان فارسی
                </p>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold text-indigo-500 px-2.5 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 self-start sm:self-auto">
              Powered by Gemini & Financial Engine
            </span>
          </div>

          {/* Quick Query Pills */}
          <div className="flex flex-wrap gap-2 pt-1">
            {[
              'وضعیت مالی کلی این ماه من چطوره؟',
              'بیشترین مخارجم به چه دسته‌ای رفته؟',
              'چقدر بدهی و طلب سررسید شده دارم؟',
              'جریان نقدی ماهانه من مثبته یا منفی؟',
            ].map((prompt, i) => (
              <button
                key={i}
                onClick={() => {
                  setAiQuestion(prompt);
                  handleAskAssistant(prompt);
                }}
                className={`text-xs px-3 py-1.5 rounded-xl border transition-all ${
                  isDark
                    ? 'bg-slate-800/60 hover:bg-slate-800 border-slate-700 text-slate-300'
                    : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-700 shadow-xs'
                }`}
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input & Voice Bar */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={aiQuestion}
                onChange={(e) => setAiQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAskAssistant(aiQuestion);
                }}
                placeholder={isAiListening ? 'در حال شنیدن صدای شما...' : 'سؤال مالی خود را بپرسید یا دکمه میکروفون را بزنید...'}
                className={`w-full ${
                  isDark
                    ? 'bg-slate-800/80 border-slate-700 text-white placeholder:text-slate-500'
                    : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 shadow-inner'
                } border rounded-2xl px-4 py-3 text-xs sm:text-sm pl-11 focus:outline-none focus:border-indigo-500`}
              />
              <button
                type="button"
                onClick={handleToggleVoiceAssistant}
                className={`absolute left-2.5 top-2.5 p-1.5 rounded-xl transition-all ${
                  isAiListening
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20'
                }`}
                title={isAiListening ? 'توقف ضبط' : 'پرسش با صدا'}
              >
                <Mic className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={isAiThinking || !aiQuestion.trim()}
              onClick={() => handleAskAssistant(aiQuestion)}
              className={`py-3 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-indigo-600/30 flex items-center gap-1.5 transition-all ${
                isAiThinking || !aiQuestion.trim() ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {isAiThinking ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" />
                  <span>در حال تحلیل...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>ارسال</span>
                </>
              )}
            </button>
          </div>

          {/* AI Response Card */}
          {aiAnswer && (
            <div
              className={`p-4 rounded-2xl border ${
                isDark
                  ? 'bg-slate-800/50 border-slate-700/80 text-slate-100'
                  : 'bg-white border-slate-200/90 text-slate-800 shadow-sm'
              } space-y-2 animate-in fade-in duration-200`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-indigo-500 animate-ping"></div>
                  <span className="text-xs font-bold text-indigo-500">پاسخ تحلیلی حسابیار:</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleSpeakAnswer(aiAnswer)}
                  className={`p-1.5 rounded-xl border text-xs flex items-center gap-1 transition-colors ${
                    isSpeaking
                      ? 'bg-indigo-500 text-white border-indigo-500'
                      : isDark
                      ? 'border-slate-700 text-slate-300 hover:bg-slate-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                  title="خواندن صوتی پاسخ"
                >
                  {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{isSpeaking ? 'توقف صوت' : 'پخش صوتی'}</span>
                </button>
              </div>
              <p className="text-xs sm:text-sm leading-relaxed text-justify">{aiAnswer}</p>
            </div>
          )}
        </section>
      )}

      {/* ========================================================================= */}
      {/* 4. BANK OVERVIEW & BUDGET STATUS (نمای حساب‌ها و بودجه‌ها) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Bank Overview Widget */}
        {isWidgetActive('bank_overview') && (
          <div
            className={`lg:col-span-7 ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            } border rounded-3xl p-5 sm:p-6 space-y-4`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                  <Building2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`font-bold text-sm sm:text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    نمای بانک‌ها و گردش ماهانه
                  </h3>
                  <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    مانده، سهم از دارایی و انتقال سریع وجه
                  </p>
                </div>
              </div>
              <button
                onClick={() => onNavigateToTab('banks')}
                className="text-xs text-emerald-500 hover:text-emerald-600 font-bold flex items-center gap-1"
              >
                <span>مدیریت کارت‌ها</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {bankSummaries.map((summary) => (
                <div
                  key={summary.bankId}
                  className={`p-4 rounded-2xl border ${
                    isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200/80'
                  } space-y-3 flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs sm:text-sm">{summary.bankName}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-500">
                        {toPersianDigits(summary.percentageOfTotal)}٪ دارایی
                      </span>
                    </div>
                    <p className="text-base sm:text-lg font-black text-emerald-500 mt-1">
                      {formatToman(summary.balance)}
                    </p>
                  </div>

                  <div className="text-[11px] space-y-1 pt-2 border-t border-slate-200/50 dark:border-slate-700/50">
                    <div className="flex justify-between text-slate-400">
                      <span>ورودی ماه:</span>
                      <span className="text-emerald-500 font-medium">+{formatCompactToman(summary.inflowMonth)}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>خروجی ماه:</span>
                      <span className="text-rose-500 font-medium">-{formatCompactToman(summary.outflowMonth)}</span>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => handleOpenTransfer(summary.bankId)}
                      className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold border transition-colors flex items-center justify-center gap-1 ${
                        isDark
                          ? 'border-slate-700 hover:bg-slate-700 text-blue-400'
                          : 'border-slate-200 hover:bg-slate-200 text-blue-600'
                      }`}
                    >
                      <ArrowLeftRight className="w-3 h-3" />
                      <span>انتقال وجه</span>
                    </button>
                    <button
                      onClick={() => onOpenManualModal('expense', summary.bankId)}
                      className={`flex-1 py-1.5 rounded-xl text-[11px] font-bold border transition-colors flex items-center justify-center gap-1 ${
                        isDark
                          ? 'border-slate-700 hover:bg-slate-700 text-slate-300'
                          : 'border-slate-200 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      <Plus className="w-3 h-3" />
                      <span>ثبت تراکنش</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Budget Overview Widget */}
        {isWidgetActive('budget_overview') && (
          <div
            className={`lg:col-span-5 ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            } border rounded-3xl p-5 sm:p-6 space-y-4 flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`font-bold text-sm sm:text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    وضعیت بودجه‌ها و سقف‌ها
                  </h3>
                  <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    پایش میزان مصرف نسبت به سقف مجاز
                  </p>
                </div>
              </div>
              <button
                onClick={() => onNavigateToTab('budgets')}
                className="text-xs text-emerald-500 hover:text-emerald-600 font-bold flex items-center gap-1"
              >
                <span>همه بودجه‌ها</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-3">
              {sortedBudgets.slice(0, 3).map((bs) => {
                const isDanger = bs.status === 'danger';
                const isWarning = bs.status === 'warning';
                return (
                  <div
                    key={bs.budget.id}
                    className={`p-3.5 rounded-2xl border ${
                      isDark ? 'bg-slate-800/30 border-slate-700/60' : 'bg-slate-50 border-slate-200/80'
                    } space-y-2`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{bs.budget.title}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isDanger
                            ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                            : isWarning
                            ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                            : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                        }`}
                      >
                        {toPersianDigits(bs.percentage)}٪ مصرف
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className={`w-full h-2 rounded-full overflow-hidden ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`}>
                      <div
                        style={{ width: `${Math.min(bs.percentage, 100)}%` }}
                        className={`h-full rounded-full transition-all duration-500 ${
                          isDanger ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                        }`}
                      ></div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>مصرف: {formatCompactToman(bs.spentAmount)}</span>
                      <span>سقف: {formatCompactToman(bs.budget.amount)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className={`pt-2 border-t ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'} flex items-center justify-between text-xs`}>
              <span>انطباق کلی با بودجه:</span>
              <span className="font-bold text-emerald-500">۹۲٪ انضباط مالی</span>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 5. AI INSIGHTS & HEALTH TRANSPARENCY (بینش‌ها و شفافیت سلامت مالی) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* AI Financial Insights Widget */}
        {isWidgetActive('ai_insights') && (
          <div
            className={`lg:col-span-6 ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            } border rounded-3xl p-5 sm:p-6 space-y-3`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`font-bold text-sm sm:text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    بینش‌ها و پیشنهادهای تحلیلی
                  </h3>
                  <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    استخراج شده از داده‌های واقعی Firestore
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {aiInsights.map((insight, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl border flex items-start gap-3 ${
                    insight.type === 'warning'
                      ? isDark ? 'bg-amber-950/20 border-amber-900/40 text-amber-200' : 'bg-amber-50/70 border-amber-200 text-amber-900'
                      : insight.type === 'positive'
                      ? isDark ? 'bg-emerald-950/20 border-emerald-900/40 text-emerald-200' : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                      : isDark ? 'bg-blue-950/20 border-blue-900/40 text-blue-200' : 'bg-blue-50/70 border-blue-200 text-blue-900'
                  }`}
                >
                  <span className="text-base shrink-0">
                    {insight.type === 'warning' ? '⚠️' : insight.type === 'positive' ? '✅' : '💡'}
                  </span>
                  <div>
                    <h5 className="font-bold text-xs">{insight.title}</h5>
                    <p className="text-[11px] opacity-90 mt-0.5 leading-relaxed">{insight.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Financial Health Score Widget */}
        {isWidgetActive('health_breakdown') && (
          <div
            className={`lg:col-span-6 ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            } border rounded-3xl p-5 sm:p-6 space-y-4 flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`font-bold text-sm sm:text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    امتیاز سلامت مالی (Health Score)
                  </h3>
                  <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    ارزیابی ساختار پایداری دارایی و تعهدات
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsHealthModalOpen(true)}
                className="text-xs text-indigo-500 hover:text-indigo-600 font-bold flex items-center gap-1"
              >
                <span>جزئیات و شفافیت</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className={`p-3 rounded-2xl border text-center ${isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] text-slate-400 block">جریان نقدی</span>
                <span className="text-xs font-bold text-emerald-500 mt-1 block">
                  {stats.netCashFlow >= 0 ? 'مثبت (+۲۰)' : 'منفی (۰)'}
                </span>
              </div>

              <div className={`p-3 rounded-2xl border text-center ${isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] text-slate-400 block">نرخ پس‌انداز</span>
                <span className="text-xs font-bold text-indigo-500 mt-1 block">
                  {toPersianDigits(stats.healthScore?.savingsRate || 0)}٪
                </span>
              </div>

              <div className={`p-3 rounded-2xl border text-center ${isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] text-slate-400 block">نسبت بدهی</span>
                <span className="text-xs font-bold text-amber-500 mt-1 block">
                  {toPersianDigits(stats.healthScore?.debtToAssetRatio || 0)}٪
                </span>
              </div>

              <div className={`p-3 rounded-2xl border text-center ${isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-[10px] text-slate-400 block">پوشش اضطراری</span>
                <span className="text-xs font-bold text-blue-500 mt-1 block">
                  {toPersianDigits(stats.healthScore?.emergencyFundMonths || 0)} ماه
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-slate-400">سطح پایداری فعلی:</span>
              <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                سطح {stats.healthScore?.grade || 'خوب'} ({toPersianDigits(stats.financialHealthScore)}/۱۰۰)
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 6. RECENT TRANSACTIONS & 7-DAY SPENDING (تراکنش‌های اخیر و نمودار ۷ روزه) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Transactions Widget */}
        {isWidgetActive('recent_transactions') && (
          <section
            className={`lg:col-span-7 ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            } border rounded-3xl p-5 sm:p-6 space-y-4`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`font-bold text-sm sm:text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    تراکنش‌های اخیر
                  </h3>
                  <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    ثبت‌های صوتی و دستی به همراه دسته‌بندی و تگ‌ها
                  </p>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex items-center gap-1 self-start sm:self-auto overflow-x-auto">
                {[
                  { id: 'all', label: 'همه' },
                  { id: 'expense', label: 'هزینه' },
                  { id: 'income', label: 'درآمد' },
                  { id: 'transfer', label: 'انتقال' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setTxFilterType(tab.id as any)}
                    className={`text-[11px] px-2.5 py-1 rounded-xl transition-all ${
                      txFilterType === tab.id
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : isDark
                        ? 'text-slate-400 hover:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredTransactions.map((tx) => (
                <div
                  key={tx.id}
                  onClick={() => onSelectTransaction(tx)}
                  className={`flex items-center justify-between p-3.5 ${
                    isDark
                      ? 'bg-slate-800/30 hover:bg-slate-800/60 border-slate-700/30'
                      : 'bg-slate-50 hover:bg-slate-100/90 border-slate-200/80'
                  } rounded-2xl border transition-all cursor-pointer group`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 ${isDark ? 'bg-slate-700/70' : 'bg-slate-200'} rounded-xl flex items-center justify-center text-base shadow-inner group-hover:scale-105 transition-transform`}>
                      {getCategoryEmoji(tx.categoryName)}
                    </div>
                    <div>
                      <p className={`text-xs sm:text-sm font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>{tx.description}</p>
                      <p className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-0.5`}>
                        {getRelativePersianTime(tx.date)} | {tx.bankName}
                        {tx.type === 'transfer' && tx.toBankName && ` ⬅️ ${tx.toBankName}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-left">
                    <p className={`font-bold text-xs sm:text-sm ${
                      tx.type === 'income' || tx.type === 'debt_receivable'
                        ? 'text-emerald-500'
                        : tx.type === 'transfer'
                        ? 'text-blue-500'
                        : 'text-rose-500'
                    }`}>
                      {tx.type === 'income' || tx.type === 'debt_receivable' ? '+' : tx.type === 'transfer' ? '⇄ ' : '-'}{formatToman(tx.amount)}
                    </p>
                    {tx.tags && tx.tags.length > 0 && (
                      <span className="text-[9px] text-teal-500 font-medium">#{tx.tags[0]}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className={`pt-2 border-t ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'} flex items-center justify-between text-xs`}>
              <span>کل تراکنش‌های ثبت شده:</span>
              <button
                onClick={() => onNavigateToTab('transactions')}
                className="text-xs text-emerald-500 hover:underline font-bold"
              >
                مشاهده همه ({toPersianDigits(stats.transactionCount)})
              </button>
            </div>
          </section>
        )}

        {/* 7-Day Spending Chart */}
        {isWidgetActive('spending_chart') && (
          <div
            className={`lg:col-span-5 ${
              isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
            } border rounded-3xl p-5 sm:p-6 space-y-4 flex flex-col justify-between`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                  <TrendingDown className="w-4 h-4" />
                </div>
                <div>
                  <h3 className={`font-bold text-sm sm:text-base ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                    روند مخارج ۷ روز اخیر
                  </h3>
                  <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>توزیع مبالغ پرداختی روزانه</p>
                </div>
              </div>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-xl ${
                isDark ? 'bg-slate-800 border-slate-700/60 text-slate-300' : 'bg-slate-100 border-slate-200 text-slate-700'
              } border`}>
                هفته: {formatCompactToman(stats.weekExpense)}
              </span>
            </div>

            <div className="pt-2">
              <div className={`grid grid-cols-7 gap-2 items-end h-40 pb-4 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                {last7Days.map((day, idx) => {
                  const heightPct = Math.max(Math.round((day.amount / maxDayAmount) * 100), 8);
                  const isToday = idx === 6;
                  return (
                    <div key={idx} className="flex flex-col items-center h-full justify-end group relative">
                      <div className="opacity-0 group-hover:opacity-100 pointer-events-none absolute -top-8 bg-slate-950 text-emerald-300 text-[10px] py-1 px-2 rounded-lg border border-slate-700 shadow-xl whitespace-nowrap transition-opacity z-20">
                        {day.fullLabel}: {formatToman(day.amount)}
                      </div>

                      <div className={`w-full max-w-[32px] ${isDark ? 'bg-slate-800/60' : 'bg-slate-100'} rounded-t-xl overflow-hidden flex flex-col justify-end h-full`}>
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-xl transition-all duration-500 ${
                            isToday
                              ? 'bg-rose-500 shadow-md shadow-rose-500/30'
                              : isDark
                              ? 'bg-slate-600 group-hover:bg-rose-500'
                              : 'bg-slate-300 group-hover:bg-rose-500'
                          }`}
                        ></div>
                      </div>
                      <span className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-2 font-medium`}>
                        {day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between pt-2.5 text-[10px] text-slate-500 font-medium">
                <span>۷ روز قبل</span>
                <span>امروز</span>
              </div>
            </div>

            <div className={`pt-2 border-t ${isDark ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'} flex items-center justify-between text-xs`}>
              <span>بیشترین مصرف ماه:</span>
              <span className="font-bold text-rose-500">{stats.topCategory?.name || 'خوراک'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      <DashboardCustomizationModal
        isOpen={isCustomizeModalOpen}
        onClose={() => setIsCustomizeModalOpen(false)}
        configs={widgetConfigs}
        onSave={handleSaveWidgetConfigs}
      />

      <FinancialHealthModal
        isOpen={isHealthModalOpen}
        onClose={() => setIsHealthModalOpen(false)}
        stats={stats}
      />

      <TransferModal
        isOpen={isTransferModalOpen}
        onClose={() => setIsTransferModalOpen(false)}
        banks={banks}
        onSave={(tx) => {
          storageService.saveTransaction(tx);
        }}
        defaultSourceBankId={transferDefaultBankId}
      />
    </div>
  );
};
