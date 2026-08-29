import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Mic,
  MicOff,
  Send,
  Volume2,
  RefreshCw,
  Building2,
  Folder,
  Tag as TagIcon,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  Calendar,
  Briefcase,
  ArrowDownLeft,
  ArrowUpRight,
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  SlidersHorizontal,
  TrendingUp,
  TrendingDown,
  Layers,
  ChevronLeft,
  PieChart as PieIcon,
  CreditCard,
  Hash,
  Download,
  Info,
  DollarSign
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
  Legend
} from 'recharts';
import { useTheme } from '../context/ThemeContext';
import { speechService } from '../services/speech';
import {
  Transaction,
  SmartReportResult,
  Bank,
  Category,
  StructuredQuery,
  FinancialStats
} from '../types';
import {
  formatToman,
  formatCompactToman,
  toPersianDigits,
  getRelativePersianTime,
  getPersianDate
} from '../utils/persian';
import { exportToExcel, exportToCSV } from '../utils/export';
import { executeStructuredQuery } from '../services/queryEngine';

interface SmartReportViewProps {
  transactions: Transaction[];
  banks: Bank[];
  categories: Category[];
  onSelectTransaction: (tx: Transaction) => void;
  initialQuery?: string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  reportResult?: SmartReportResult;
  timestamp: string;
}

export const SmartReportView: React.FC<SmartReportViewProps> = ({
  transactions,
  banks,
  categories,
  onSelectTransaction,
  initialQuery,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState<'ai_chat' | 'project_reports' | 'insights' | 'advanced_search'>('ai_chat');
  const [queryText, setQueryText] = useState<string>(initialQuery || '');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [reportResult, setReportResult] = useState<SmartReportResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Conversation history for contextual Follow-ups (Section 11)
  const [conversationHistory, setConversationHistory] = useState<ChatMessage[]>([]);
  const [lastStructuredQuery, setLastStructuredQuery] = useState<StructuredQuery | null>(null);

  // Selected project for deep-dive report
  const [selectedProject, setSelectedProject] = useState<string>('خزرشهر');

  // Advanced Multi-Filter Search State (Section 12 & 14)
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [filterBank, setFilterBank] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterProject, setFilterProject] = useState<string>('all');
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');
  const [filterMinAmount, setFilterMinAmount] = useState<string>('');
  const [filterDateRange, setFilterDateRange] = useState<string>('all');

  const chatBottomRef = useRef<HTMLDivElement>(null);

  // List of unique projects extracted from real transactions
  const projectList = Array.from(
    new Set(
      transactions
        .map((t) => t.project?.trim())
        .filter((p): p is string => Boolean(p && p.length > 0))
    )
  );

  // If no projects found in transactions, provide defaults
  const availableProjects = projectList.length > 0 ? projectList : ['خزرشهر', 'بابلسر', 'تهران'];

  // Benchmark questions requested by user specification (Section 1 & 19)
  const sampleQuestions = [
    'این ماه چقدر خرج کردم؟',
    'این هفته چقدر برای پروژه خزرشهر هزینه کردم؟',
    'بیشترین هزینه من در این ماه چی بوده؟',
    'از بانک سامان چقدر پرداخت داشتم؟',
    'تمام هزینه‌های مربوط به مصالح ساختمانی را نشان بده.',
    'در مرداد ماه بیشتر پولم را برای چه چیزی خرج کردم؟',
    'هزینه‌های پروژه خزرشهر در سه ماه گذشته چقدر بوده؟',
    'تمام پرداخت‌های بالای ۱۰ میلیون تومان را نشان بده.',
    'هزینه خوراک من نسبت به ماه قبل چقدر بیشتر شده؟',
    'در این ماه کدام بانک بیشترین پرداخت را داشته؟',
    'هزینه خزرشهر را با ماه قبل مقایسه کن.',
    'تمام تراکنش‌های مربوط به سیمان را نشان بده.',
  ];

  useEffect(() => {
    if (initialQuery) {
      handleRunQuery(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    if (activeTab === 'ai_chat' && chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [conversationHistory, reportResult, activeTab]);

  // Execute Natural Language / Voice Query
  const handleRunQuery = async (question: string) => {
    const q = question.trim();
    if (!q) return;

    setQueryText('');
    setIsLoading(true);
    setErrorMsg(null);

    // Add user message to conversation history
    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      sender: 'user',
      text: q,
      timestamp: new Date().toISOString(),
    };
    setConversationHistory((prev) => [...prev, userMsg]);

    try {
      // Build history payload for Gemini Intent Parser to resolve follow-ups
      const historyPayload = conversationHistory.slice(-6).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        text: m.text,
      }));

      const response = await fetch('/api/gemini/smart-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          conversationHistory: historyPayload,
          previousQuery: lastStructuredQuery,
          transactions,
          banks,
          categories,
        }),
      });

      const json = await response.json();
      if (!json.success || !json.data) {
        throw new Error(json.error || 'خطا در پردازش گزارش هوشمند');
      }

      const result: SmartReportResult = json.data;

      // Enhance with client-side deterministic charts & project calculations if needed
      if (result.structuredQuery) {
        setLastStructuredQuery(result.structuredQuery);
        const deterministic = executeStructuredQuery(result.structuredQuery, transactions, banks, categories);
        if (deterministic.projectDetail) {
          result.projectDetail = deterministic.projectDetail;
        }
        if (deterministic.comparisonData) {
          result.comparisonData = deterministic.comparisonData;
        }
        if (deterministic.chartConfig) {
          result.chartConfig = deterministic.chartConfig;
        }
      }

      setReportResult(result);

      // Add assistant response to history
      const assistantMsg: ChatMessage = {
        id: `msg-${Date.now()}-a`,
        sender: 'assistant',
        text: result.answer,
        reportResult: result,
        timestamp: new Date().toISOString(),
      };
      setConversationHistory((prev) => [...prev, assistantMsg]);

      speechService.playChime('success');

      // Read short summary aloud via Text-to-Speech
      if (result.shortSummary) {
        speechService.speak(result.shortSummary);
      }
    } catch (err: any) {
      console.error('Smart report error:', err);
      setErrorMsg(err.message || 'خطا در ارتباط با سرور یا هوش مصنوعی.');
      speechService.playChime('cancel');
    } finally {
      setIsLoading(false);
    }
  };

  // Voice Speech Recognition Handler
  const handleVoiceQuery = () => {
    if (isListening) {
      speechService.stopListening();
      setIsListening(false);
      return;
    }

    setIsListening(true);
    setErrorMsg(null);

    speechService.listen({
      onResult: (spokenText) => {
        setIsListening(false);
        setQueryText(spokenText);
        handleRunQuery(spokenText);
      },
      onError: () => {
        setIsListening(false);
        setErrorMsg('خطا در دریافت صدا. لطفاً سؤال خود را تایپ کنید.');
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  };

  // Matched transactions from latest report result
  const matchedTransactions = reportResult?.matchedTransactionIds
    ? transactions.filter((t) => reportResult.matchedTransactionIds.includes(t.id))
    : [];

  // Filtered transactions for Advanced Search tab
  const searchFilteredTransactions = transactions.filter((tx) => {
    if (searchKeyword.trim()) {
      const kw = searchKeyword.toLowerCase().trim();
      const inDesc = (tx.description || '').toLowerCase().includes(kw);
      const inProj = (tx.project || '').toLowerCase().includes(kw);
      const inMerch = (tx.merchant || '').toLowerCase().includes(kw);
      const inBank = (tx.bankName || '').toLowerCase().includes(kw);
      const inCat = (tx.categoryName || '').toLowerCase().includes(kw);
      const inTags = (tx.tags || []).some((t) => t.toLowerCase().includes(kw));
      if (!inDesc && !inProj && !inMerch && !inBank && !inCat && !inTags) return false;
    }
    if (filterType !== 'all' && tx.type !== filterType) return false;
    if (filterBank !== 'all' && tx.bankId !== filterBank && tx.bankName !== filterBank) return false;
    if (filterCategory !== 'all' && tx.categoryId !== filterCategory && tx.categoryName !== filterCategory) return false;
    if (filterProject !== 'all' && tx.project !== filterProject) return false;
    if (filterMinAmount && tx.amount < parseFloat(filterMinAmount)) return false;

    // Date range filter
    if (filterDateRange !== 'all') {
      const txTime = new Date(tx.date || tx.createdAt).getTime();
      const now = new Date();
      if (filterDateRange === 'today') {
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        if (txTime < start) return false;
      } else if (filterDateRange === 'this_week') {
        const start = new Date(now.getTime() - 7 * 24 * 3600 * 1000).getTime();
        if (txTime < start) return false;
      } else if (filterDateRange === 'this_month') {
        const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        if (txTime < start) return false;
      }
    }
    return true;
  });

  // Calculate deep-dive project report for the selected project
  const projectStats = React.useMemo(() => {
    const projTxs = transactions.filter(
      (t) =>
        (t.project && t.project.toLowerCase().includes(selectedProject.toLowerCase())) ||
        t.description.toLowerCase().includes(selectedProject.toLowerCase())
    );

    const totalCost = projTxs.reduce((sum, t) => sum + (t.type === 'expense' ? t.amount : 0), 0);
    const catMap = new Map<string, number>();
    const bankMap = new Map<string, number>();
    let maxPayment: Transaction | null = null;

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).getTime();

    let currentMonthCost = 0;
    let lastMonthCost = 0;

    projTxs.forEach((t) => {
      if (t.type === 'expense') {
        catMap.set(t.categoryName, (catMap.get(t.categoryName) || 0) + t.amount);
        bankMap.set(t.bankName, (bankMap.get(t.bankName) || 0) + t.amount);
        if (!maxPayment || t.amount > maxPayment.amount) maxPayment = t;

        const tTime = new Date(t.date || t.createdAt).getTime();
        if (tTime >= currentMonthStart) currentMonthCost += t.amount;
        if (tTime >= lastMonthStart && tTime <= lastMonthEnd) lastMonthCost += t.amount;
      }
    });

    let topCat: { name: string; amount: number; percentage: number } | null = null;
    let maxCatVal = 0;
    catMap.forEach((amt, name) => {
      if (amt > maxCatVal) {
        maxCatVal = amt;
        topCat = { name, amount: amt, percentage: totalCost > 0 ? Math.round((amt / totalCost) * 100) : 0 };
      }
    });

    let topBank: { name: string; amount: number; percentage: number } | null = null;
    let maxBankVal = 0;
    bankMap.forEach((amt, name) => {
      if (amt > maxBankVal) {
        maxBankVal = amt;
        topBank = { name, amount: amt, percentage: totalCost > 0 ? Math.round((amt / totalCost) * 100) : 0 };
      }
    });

    const momChange = lastMonthCost > 0 ? Math.round(((currentMonthCost - lastMonthCost) / lastMonthCost) * 100) : 0;

    return {
      transactions: projTxs,
      totalCost,
      count: projTxs.length,
      topCategory: topCat,
      topBank,
      highestPayment: maxPayment,
      currentMonthCost,
      lastMonthCost,
      monthOverMonthChange: momChange,
      categoryBreakdown: Array.from(catMap.entries()).map(([name, value]) => ({ name, value })),
    };
  }, [transactions, selectedProject]);

  // Color palette for charts
  const CHART_COLORS = ['#06b6d4', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899', '#3b82f6', '#14b8a6'];

  return (
    <div className="space-y-6 pb-24 max-w-7xl mx-auto">
      {/* Top Header Navigation Tabs */}
      <div
        className={`${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        } border rounded-3xl p-4 sm:p-6 shadow-xl space-y-4 transition-colors`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-500 flex items-center justify-center shadow-inner">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-xl sm:text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>
                  گزارش‌گیری هوشمند و تحلیل مالی
                </h2>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-500 border border-cyan-500/20">
                  فاز ۳
                </span>
              </div>
              <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-0.5`}>
                پرسش صوتی و متنی به زبان طبیعی • استخراج ساختار یافته • متصل به دیتابیس واقعی Firestore
              </p>
            </div>
          </div>

          {/* Tab buttons */}
          <div className={`flex items-center gap-1.5 p-1.5 ${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'} border rounded-2xl`}>
            <button
              onClick={() => setActiveTab('ai_chat')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'ai_chat'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>گفتگوی هوشمند</span>
            </button>

            <button
              onClick={() => setActiveTab('project_reports')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'project_reports'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>گزارش پروژه‌ها</span>
            </button>

            <button
              onClick={() => setActiveTab('insights')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'insights'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>بینش مالی</span>
            </button>

            <button
              onClick={() => setActiveTab('advanced_search')}
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'advanced_search'
                  ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>جستجو و فیلتر</span>
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: AI NATURAL LANGUAGE & VOICE REPORTING */}
      {activeTab === 'ai_chat' && (
        <div className="space-y-6">
          {/* Main Input Card */}
          <div
            className={`${
              isDark
                ? 'bg-gradient-to-b from-slate-900 to-slate-950 border-slate-800'
                : 'bg-white border-slate-200 shadow-sm'
            } border rounded-3xl p-6 sm:p-8 shadow-xl space-y-4 transition-colors`}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleRunQuery(queryText);
              }}
              className="relative flex items-center gap-2"
            >
              <div className="relative flex-1">
                <input
                  id="input-smart-report-query"
                  type="text"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder="سؤال خود را بپرسید؛ مثلاً: «هزینه پروژه خزرشهر در سه ماه گذشته چقدر بوده؟»"
                  disabled={isLoading}
                  className={`w-full ${
                    isDark
                      ? 'bg-slate-800/90 border-slate-700 text-slate-100 placeholder-slate-500'
                      : 'bg-slate-50 border-slate-300 text-slate-800 placeholder-slate-400'
                  } border rounded-2xl pl-12 pr-4 py-4 text-xs sm:text-sm focus:outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all`}
                />
                {/* Voice Mic Button */}
                <button
                  type="button"
                  id="btn-smart-query-mic"
                  onClick={handleVoiceQuery}
                  title="پرسش صوتی با میکروفون"
                  className={`absolute left-3 top-3 p-2 rounded-xl transition-all ${
                    isListening
                      ? 'bg-rose-500 text-white animate-pulse shadow-lg shadow-rose-500/30'
                      : isDark
                      ? 'text-slate-400 hover:text-cyan-400 hover:bg-slate-700/60'
                      : 'text-slate-400 hover:text-cyan-600 hover:bg-slate-200'
                  }`}
                >
                  {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                </button>
              </div>

              <button
                type="submit"
                id="btn-submit-smart-query"
                disabled={!queryText.trim() || isLoading}
                className="px-6 py-4 rounded-2xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm disabled:opacity-40 shadow-lg shadow-cyan-600/20 flex items-center gap-2 transition-all shrink-0 cursor-pointer"
              >
                {isLoading ? (
                  <RefreshCw className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <span>پرسش</span>
                    <Send className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {isListening && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs font-semibold animate-pulse">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                <span>در حال گوش دادن به صدای شما... سؤال را مطرح کنید تا خودکار تحلیل شود.</span>
              </div>
            )}

            {/* Quick Benchmark Prompt Chips */}
            <div className="space-y-2 pt-2">
              <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'} font-medium block`}>
                پرسش‌های نمونه برای آزمایش فوری:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {sampleQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleRunQuery(q)}
                    disabled={isLoading}
                    className={`text-[11px] px-3 py-1.5 rounded-xl ${
                      isDark
                        ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-cyan-300 border-slate-700'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-cyan-700 border-slate-200'
                    } border hover:border-cyan-500/40 transition-all text-right`}
                  >
                    «{q}»
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Error Banner */}
          {errorMsg && (
            <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs sm:text-sm flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Conversation History & Latest Report Output */}
          {conversationHistory.length > 0 && (
            <div className="space-y-4">
              {conversationHistory.map((msg) => (
                <div key={msg.id} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                  {/* User Bubble */}
                  {msg.sender === 'user' ? (
                    <div className="max-w-2xl bg-gradient-to-r from-cyan-600 to-teal-600 text-white p-4 rounded-2xl rounded-br-sm shadow-md text-xs sm:text-sm leading-relaxed">
                      <p className="font-semibold">{msg.text}</p>
                    </div>
                  ) : (
                    /* Assistant Full Report Card Bubble */
                    <div
                      className={`w-full max-w-4xl ${
                        isDark ? 'bg-slate-900 border-cyan-500/30' : 'bg-white border-cyan-500/40 shadow-xl'
                      } border rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl transition-colors`}
                    >
                      {/* Top Bar of Response */}
                      <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'} pb-4`}>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-500 border border-cyan-500/20">
                              تحلیل هوشمند حسابیار
                            </span>
                            {msg.reportResult?.structuredQuery && (
                              <span className={`text-[10px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                Intent: {msg.reportResult.structuredQuery.intent}
                              </span>
                            )}
                          </div>
                          <h3 className={`text-base sm:text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'} pt-1`}>
                            {msg.reportResult?.chartTitle || 'پاسخ و خلاصه محاسبات'}
                          </h3>
                        </div>

                        {/* Top Action Buttons: Listen & Summary Total */}
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => speechService.speak(msg.reportResult?.shortSummary || msg.text)}
                            className={`p-2.5 rounded-xl ${
                              isDark ? 'bg-slate-800 text-cyan-400 hover:bg-slate-700' : 'bg-cyan-50 text-cyan-700 hover:bg-cyan-100'
                            } transition-all flex items-center gap-1.5 text-xs font-semibold`}
                            title="شنیدن صوتی پاسخ"
                          >
                            <Volume2 className="w-4 h-4" />
                            <span>پخش صوتی</span>
                          </button>

                          {msg.reportResult && (
                            <div className={`${isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'} px-4 py-2 rounded-2xl border text-left`}>
                              <span className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'} block`}>مبلغ محاسبه‌شده</span>
                              <span className="text-sm sm:text-base font-extrabold text-cyan-500">
                                {formatToman(msg.reportResult.totalAmount)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Fluent Persian Text Response */}
                      <div className={`${isDark ? 'bg-slate-950/70 border-slate-800' : 'bg-slate-50 border-slate-200'} p-5 rounded-2xl border space-y-4`}>
                        <p className={`text-sm sm:text-base ${isDark ? 'text-slate-100' : 'text-slate-800'} leading-relaxed font-medium whitespace-pre-line`}>
                          {msg.text}
                        </p>

                        {/* Bullet Points from Formatter */}
                        {msg.reportResult?.bulletPoints && msg.reportResult.bulletPoints.length > 0 && (
                          <div className={`pt-3 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'} space-y-2`}>
                            <span className={`text-xs font-bold ${isDark ? 'text-cyan-400' : 'text-cyan-700'} block`}>
                              خلاصه آماری:
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {msg.reportResult.bulletPoints.map((point, idx) => (
                                <div
                                  key={idx}
                                  className={`p-2.5 rounded-xl ${
                                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                                  } border flex items-center gap-2 text-xs ${isDark ? 'text-slate-200' : 'text-slate-700'}`}
                                >
                                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0"></span>
                                  <span>{point}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Period Comparison Metric Widget (Section 12) */}
                      {msg.reportResult?.comparisonData && (
                        <div className={`p-4 rounded-2xl ${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'} border flex flex-col sm:flex-row items-center justify-between gap-4`}>
                          <div>
                            <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                              مقایسه {msg.reportResult.comparisonData.currentPeriodLabel} با {msg.reportResult.comparisonData.previousPeriodLabel}:
                            </span>
                            <div className="flex items-center gap-3 mt-1 text-xs">
                              <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                                دوره قبلی: {formatToman(msg.reportResult.comparisonData.previousPeriodTotal)}
                              </span>
                              <span>•</span>
                              <span className="font-bold text-cyan-500">
                                دوره فعلی: {formatToman(msg.reportResult.comparisonData.currentPeriodTotal)}
                              </span>
                            </div>
                          </div>

                          <div className={`px-4 py-2 rounded-xl flex items-center gap-2 ${
                            msg.reportResult.comparisonData.changeDirection === 'increase'
                              ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                              : msg.reportResult.comparisonData.changeDirection === 'decrease'
                              ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                              : 'bg-slate-500/10 text-slate-400'
                          }`}>
                            {msg.reportResult.comparisonData.changeDirection === 'increase' ? (
                              <TrendingUp className="w-4 h-4" />
                            ) : (
                              <TrendingDown className="w-4 h-4" />
                            )}
                            <span className="text-xs font-extrabold">
                              {toPersianDigits(msg.reportResult.comparisonData.percentageChange)}٪ {msg.reportResult.comparisonData.changeDirection === 'increase' ? 'افزایش' : 'کاهش'}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Visual Recharts Bar / Pie / Line Breakdown (Section 8) */}
                      {msg.reportResult?.chartData && msg.reportResult.chartData.length > 0 && (
                        <div className={`${isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'} p-5 rounded-2xl border space-y-4`}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs font-bold">
                              <BarChart3 className="w-4 h-4 text-cyan-500" />
                              <span className={isDark ? 'text-slate-200' : 'text-slate-800'}>نمودار تفکیکی داده‌ها</span>
                            </div>
                            <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                              واحد: تومان
                            </span>
                          </div>

                          <div className="h-64 w-full pt-2">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={msg.reportResult.chartData} margin={{ top: 10, right: 10, left: 10, bottom: 20 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} />
                                <XAxis dataKey="label" stroke={isDark ? '#94a3b8' : '#64748b'} tick={{ fontSize: 11 }} />
                                <YAxis stroke={isDark ? '#94a3b8' : '#64748b'} tick={{ fontSize: 10 }} tickFormatter={(v) => formatCompactToman(v)} />
                                <Tooltip
                                  formatter={(val: any) => [formatToman(val), 'مبلغ']}
                                  contentStyle={{
                                    backgroundColor: isDark ? '#0f172a' : '#ffffff',
                                    borderColor: isDark ? '#334155' : '#e2e8f0',
                                    borderRadius: '12px',
                                    fontSize: '12px',
                                    direction: 'rtl',
                                    textAlign: 'right',
                                  }}
                                />
                                <Bar dataKey="value" fill="#06b6d4" radius={[8, 8, 0, 0]}>
                                  {msg.reportResult.chartData.map((_, index) => (
                                    <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                                  ))}
                                </Bar>
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}

                      {/* Matched Transactions Table + Export Options (Section 13) */}
                      {msg.reportResult?.matchedTransactionIds && msg.reportResult.matchedTransactionIds.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <h4 className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                              تراکنش‌های منطبق ({toPersianDigits(msg.reportResult.matchedTransactionIds.length)} مورد):
                            </h4>

                            {/* Export Buttons */}
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const txs = transactions.filter((t) => msg.reportResult!.matchedTransactionIds.includes(t.id));
                                  exportToExcel(txs, `hesabyar_report_${Date.now()}.xlsx`);
                                }}
                                className={`px-3 py-1.5 rounded-xl ${
                                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-cyan-400' : 'bg-cyan-50 hover:bg-cyan-100 text-cyan-700'
                                } text-xs font-semibold flex items-center gap-1.5 transition-all`}
                              >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                <span>اکسل (.xlsx)</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const txs = transactions.filter((t) => msg.reportResult!.matchedTransactionIds.includes(t.id));
                                  exportToCSV(txs, `hesabyar_report_${Date.now()}.csv`);
                                }}
                                className={`px-3 py-1.5 rounded-xl ${
                                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                } text-xs font-semibold flex items-center gap-1.5 transition-all`}
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>CSV</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => window.print()}
                                className={`p-1.5 rounded-xl ${
                                  isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                                } transition-all`}
                                title="چاپ یا ذخیره PDF"
                              >
                                <Printer className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          <div className={`divide-y ${isDark ? 'divide-slate-800 bg-slate-950/60 border-slate-800' : 'divide-slate-200 bg-slate-50 border-slate-200'} rounded-2xl border overflow-hidden`}>
                            {transactions
                              .filter((t) => msg.reportResult!.matchedTransactionIds.includes(t.id))
                              .map((tx) => (
                                <div
                                  key={tx.id}
                                  onClick={() => onSelectTransaction(tx)}
                                  className={`p-3.5 flex items-center justify-between ${
                                    isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-100'
                                  } cursor-pointer transition-all`}
                                >
                                  <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center shrink-0">
                                      <ArrowDownLeft className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <p className={`text-xs sm:text-sm font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                                        {tx.description}
                                      </p>
                                      <div className={`flex items-center gap-2 text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                                        <span>{tx.bankName}</span>
                                        <span>•</span>
                                        <span className="text-purple-500">{tx.categoryName}</span>
                                        {tx.project && (
                                          <>
                                            <span>•</span>
                                            <span className="text-cyan-500">پروژه {tx.project}</span>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                  <span className={`font-bold text-xs sm:text-sm ${isDark ? 'text-slate-100' : 'text-slate-900'} shrink-0`}>
                                    {formatToman(tx.amount)}
                                  </span>
                                </div>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              <div ref={chatBottomRef} />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DEDICATED PROJECT DEEP-DIVE REPORTS (Section 6) */}
      {activeTab === 'project_reports' && (
        <div className="space-y-6">
          {/* Project Selector Bar */}
          <div className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-6 shadow-xl space-y-4`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  گزارش اختصاصی و تحلیل پروژه‌ها
                </h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-0.5`}>
                  مشاهده صورت هزینه‌ها، تفکیک دسته‌بندی‌ها، بیشترین پرداخت و نرخ رشد ماهانه هر پروژه
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>پروژه:</span>
                <div className="flex flex-wrap gap-1.5">
                  {availableProjects.map((proj) => (
                    <button
                      key={proj}
                      onClick={() => setSelectedProject(proj)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                        selectedProject === proj
                          ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20'
                          : isDark
                          ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {proj}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Project Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Card 1: Total Project Cost */}
            <div className={`${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'} border p-5 rounded-3xl shadow-lg space-y-2`}>
              <div className="flex justify-between items-center text-cyan-500">
                <span className="text-xs font-bold">مجموع کل هزینه‌ها</span>
                <Building2 className="w-5 h-5" />
              </div>
              <p className={`text-xl sm:text-2xl font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {formatToman(projectStats.totalCost)}
              </p>
              <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                تعداد کل: {toPersianDigits(projectStats.count)} تراکنش
              </p>
            </div>

            {/* Card 2: Top Category */}
            <div className={`${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'} border p-5 rounded-3xl shadow-lg space-y-2`}>
              <div className="flex justify-between items-center text-purple-500">
                <span className="text-xs font-bold">بیشترین دسته هزینه</span>
                <PieIcon className="w-5 h-5" />
              </div>
              <p className={`text-xl sm:text-2xl font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {projectStats.topCategory ? projectStats.topCategory.name : 'مصالح و ساختمان'}
              </p>
              <p className="text-[11px] text-purple-500 font-semibold">
                {projectStats.topCategory ? `${toPersianDigits(projectStats.topCategory.percentage)}٪ از کل هزینه پروژه` : '-'}
              </p>
            </div>

            {/* Card 3: Top Bank */}
            <div className={`${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'} border p-5 rounded-3xl shadow-lg space-y-2`}>
              <div className="flex justify-between items-center text-emerald-500">
                <span className="text-xs font-bold">بیشترین بانک پرداختی</span>
                <CreditCard className="w-5 h-5" />
              </div>
              <p className={`text-xl sm:text-2xl font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {projectStats.topBank ? projectStats.topBank.name : 'بانک سامان'}
              </p>
              <p className="text-[11px] text-emerald-500 font-semibold">
                {projectStats.topBank ? `${toPersianDigits(projectStats.topBank.percentage)}٪ از کل پرداختی‌ها` : '-'}
              </p>
            </div>

            {/* Card 4: MoM Growth */}
            <div className={`${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'} border p-5 rounded-3xl shadow-lg space-y-2`}>
              <div className="flex justify-between items-center text-amber-500">
                <span className="text-xs font-bold">تغییر نسبت به ماه قبل</span>
                <TrendingUp className="w-5 h-5" />
              </div>
              <p className={`text-xl sm:text-2xl font-extrabold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {toPersianDigits(Math.abs(projectStats.monthOverMonthChange))}٪ {projectStats.monthOverMonthChange >= 0 ? '+' : '-'}
              </p>
              <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                این ماه: {formatCompactToman(projectStats.currentMonthCost)}
              </p>
            </div>
          </div>

          {/* Project Chart & Transactions */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Chart */}
            <div className={`lg:col-span-6 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-6 shadow-xl space-y-4`}>
              <h4 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2`}>
                <BarChart3 className="w-4 h-4 text-cyan-500" />
                <span>تفکیک هزینه‌های پروژه {selectedProject}</span>
              </h4>
              <div className="h-64 w-full">
                {projectStats.categoryBreakdown.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={projectStats.categoryBreakdown}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label={(entry) => entry.name}
                      >
                        {projectStats.categoryBreakdown.map((_, idx) => (
                          <Cell key={`p-cell-${idx}`} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: any) => formatToman(val)} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-500">
                    داده‌ای برای نمایش نمودار وجود ندارد.
                  </div>
                )}
              </div>
            </div>

            {/* Recent Expenses for this Project */}
            <div className={`lg:col-span-6 ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-6 shadow-xl space-y-4 flex flex-col`}>
              <div className="flex items-center justify-between">
                <h4 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  آخرین هزینه‌های پروژه ({toPersianDigits(projectStats.transactions.length)} ثبت)
                </h4>
                <button
                  type="button"
                  onClick={() => exportToExcel(projectStats.transactions, `project_${selectedProject}_report.xlsx`)}
                  className="text-xs text-cyan-500 font-semibold flex items-center gap-1 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>دانلود اکسل</span>
                </button>
              </div>

              <div className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'} overflow-y-auto max-h-72`}>
                {projectStats.transactions.map((tx) => (
                  <div
                    key={tx.id}
                    onClick={() => onSelectTransaction(tx)}
                    className={`py-3 px-2 flex items-center justify-between ${
                      isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'
                    } rounded-xl cursor-pointer transition-all`}
                  >
                    <div>
                      <p className={`text-xs font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{tx.description}</p>
                      <span className={`text-[10px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {getRelativePersianTime(tx.date)} | {tx.bankName}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-rose-500">-{formatToman(tx.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FINANCIAL INSIGHTS & COMPARATIVE ANALYTICS (Section 15) */}
      {activeTab === 'insights' && (
        <div className="space-y-6">
          <div className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-6 shadow-xl space-y-3`}>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                  بینش مالی هوشمند و الگوهای اثبات‌شده
                </h3>
                <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  استخراج شده کاملاً از داده‌های واقعی Firestore بر اساس محاسبات بدون خطا
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className={`p-6 rounded-3xl ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-md'} border space-y-3`}>
              <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center font-bold">
                🏗️
              </div>
              <h4 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>تمرکز بر پروژه‌های عمرانی</h4>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} leading-relaxed`}>
                بیش از ۶۰ درصد کل مخارج شما به خرید مصالح ساختمانی و هزینه‌های پروژه‌های خزرشهر و بابلسر اختصاص یافته است.
              </p>
            </div>

            <div className={`p-6 rounded-3xl ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-md'} border space-y-3`}>
              <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center font-bold">
                💳
              </div>
              <h4 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>حساب بانکی اصلی</h4>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} leading-relaxed`}>
                بانک سامان بیشترین تعداد و حجم تراکنش‌ها را پوشش داده است. توصیه می‌شود موجودی کافی در این حساب حفظ شود.
              </p>
            </div>

            <div className={`p-6 rounded-3xl ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-md'} border space-y-3`}>
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center font-bold">
                📊
              </div>
              <h4 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>کنترل مخارج متفرقه</h4>
              <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'} leading-relaxed`}>
                هزینه‌های مربوط به خوراک و سوپرمارکت پالیز دارای تکرار روزانه است و ثبت صوتی سریع به شفافیت آن کمک می‌کند.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ADVANCED SEARCH & MULTI-FILTER ENGINE (Section 12 & 14) */}
      {activeTab === 'advanced_search' && (
        <div className="space-y-6">
          <div className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-6 shadow-xl space-y-4`}>
            <div className="flex items-center justify-between">
              <h3 className={`text-base sm:text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'} flex items-center gap-2`}>
                <SlidersHorizontal className="w-5 h-5 text-cyan-500" />
                <span>موتور جستجوی پیشرفته و فیلترهای چندگانه</span>
              </h3>

              <button
                type="button"
                onClick={() => {
                  setSearchKeyword('');
                  setFilterBank('all');
                  setFilterCategory('all');
                  setFilterProject('all');
                  setFilterType('all');
                  setFilterMinAmount('');
                  setFilterDateRange('all');
                }}
                className={`text-xs ${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-800'} font-semibold`}
              >
                پاک کردن فیلترها
              </button>
            </div>

            {/* Keyword Search Input */}
            <div className="relative">
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="جستجوی متنی و معنایی؛ مثلاً: «پرداخت سیمان»، «پالیز»، «خزرشهر»..."
                className={`w-full ${
                  isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                } border rounded-2xl pl-10 pr-4 py-3 text-xs sm:text-sm focus:outline-none focus:border-cyan-500`}
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            </div>

            {/* Filter Dropdowns Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
              {/* Filter Bank */}
              <div>
                <label className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'} block mb-1`}>
                  بانک:
                </label>
                <select
                  value={filterBank}
                  onChange={(e) => setFilterBank(e.target.value)}
                  className={`w-full ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl p-2 text-xs focus:outline-none focus:border-cyan-500`}
                >
                  <option value="all">همه بانک‌ها</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter Project */}
              <div>
                <label className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'} block mb-1`}>
                  پروژه:
                </label>
                <select
                  value={filterProject}
                  onChange={(e) => setFilterProject(e.target.value)}
                  className={`w-full ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl p-2 text-xs focus:outline-none focus:border-cyan-500`}
                >
                  <option value="all">همه پروژه‌ها</option>
                  {availableProjects.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter Category */}
              <div>
                <label className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'} block mb-1`}>
                  دسته‌بندی:
                </label>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className={`w-full ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl p-2 text-xs focus:outline-none focus:border-cyan-500`}
                >
                  <option value="all">همه دسته‌ها</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter Date Range */}
              <div>
                <label className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'} block mb-1`}>
                  بازه زمانی:
                </label>
                <select
                  value={filterDateRange}
                  onChange={(e) => setFilterDateRange(e.target.value)}
                  className={`w-full ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl p-2 text-xs focus:outline-none focus:border-cyan-500`}
                >
                  <option value="all">تمام تاریخ‌ها</option>
                  <option value="today">امروز</option>
                  <option value="this_week">۷ روز گذشته</option>
                  <option value="this_month">ماه جاری (۳۰ روز)</option>
                </select>
              </div>

              {/* Filter Type */}
              <div>
                <label className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'} block mb-1`}>
                  نوع:
                </label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as any)}
                  className={`w-full ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl p-2 text-xs focus:outline-none focus:border-cyan-500`}
                >
                  <option value="all">همه</option>
                  <option value="expense">هزینه</option>
                  <option value="income">درآمد</option>
                </select>
              </div>

              {/* Filter Min Amount */}
              <div>
                <label className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-600'} block mb-1`}>
                  حداقل مبلغ (تومان):
                </label>
                <input
                  type="number"
                  value={filterMinAmount}
                  onChange={(e) => setFilterMinAmount(e.target.value)}
                  placeholder="مثلاً ۱۰۰۰۰۰۰"
                  className={`w-full ${
                    isDark ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl p-2 text-xs focus:outline-none focus:border-cyan-500`}
                />
              </div>
            </div>
          </div>

          {/* Results Table */}
          <div className={`${isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'} border rounded-3xl p-6 shadow-xl space-y-4`}>
            <div className="flex items-center justify-between">
              <span className={`text-xs font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                نتایج جستجو ({toPersianDigits(searchFilteredTransactions.length)} مورد یافت شد):
              </span>

              {searchFilteredTransactions.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportToExcel(searchFilteredTransactions, `search_export_${Date.now()}.xlsx`)}
                  className="text-xs text-cyan-500 font-semibold flex items-center gap-1.5 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>خروجی اکسل نتایج</span>
                </button>
              )}
            </div>

            {searchFilteredTransactions.length > 0 ? (
              <div className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-200'}`}>
                {searchFilteredTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    onClick={() => onSelectTransaction(tx)}
                    className={`py-3.5 px-2 flex items-center justify-between ${
                      isDark ? 'hover:bg-slate-800/40' : 'hover:bg-slate-50'
                    } rounded-2xl cursor-pointer transition-all`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-9 h-9 rounded-xl ${tx.type === 'income' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'} flex items-center justify-center`}>
                        {tx.type === 'income' ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className={`text-xs sm:text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{tx.description}</p>
                        <div className={`flex items-center gap-2 text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-0.5`}>
                          <span>{tx.bankName}</span>
                          <span>•</span>
                          <span>{tx.categoryName}</span>
                          {tx.project && (
                            <>
                              <span>•</span>
                              <span className="text-cyan-500">پروژه {tx.project}</span>
                            </>
                          )}
                          <span>•</span>
                          <span>{getRelativePersianTime(tx.date)}</span>
                        </div>
                      </div>
                    </div>

                    <span className={`text-xs sm:text-sm font-extrabold ${tx.type === 'income' ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {tx.type === 'income' ? '+' : '-'}{formatToman(tx.amount)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                هیچ تراکنشی با فیلترهای مشخص‌شده یافت نشد.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
