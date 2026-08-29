import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Receipt,
  Sparkles,
  Building2,
  FolderTree,
  Mic,
  Plus,
  TrendingDown,
  Volume2,
  VolumeX,
  RefreshCw,
  Wallet,
  Settings,
  Tag as TagIcon,
  Sun,
  Moon,
  HandCoins,
  PieChart as PieIcon,
  Repeat,
  Wifi,
  WifiOff,
  Database,
  Download,
  Upload,
  MessageSquarePlus,
  ShieldCheck,
} from 'lucide-react';
import { storage } from './services/storage';
import { speechService } from './services/speech';
import { useTheme } from './context/ThemeContext';
import { Transaction, Bank, Category, Tag, FinancialStats, Debt, Budget, RecurringTransaction, BudgetStatus, UserProfile, APP_VERSION } from './types';
import { DashboardView } from './components/DashboardView';
import { TransactionsView } from './components/TransactionsView';
import { SmartReportView } from './components/SmartReportView';
import { DebtsView } from './components/DebtsView';
import { BudgetsView } from './components/BudgetsView';
import { RecurringView } from './components/RecurringView';
import { BanksView } from './components/BanksView';
import { CategoriesView } from './components/CategoriesView';
import { SettingsView } from './components/SettingsView';
import { OnboardingModal } from './components/OnboardingModal';
import { BetaFeedbackModal } from './components/BetaFeedbackModal';
import { ProductionChecklistView } from './components/ProductionChecklistView';
import { VoiceModal } from './components/VoiceModal';
import { ManualTransactionModal } from './components/ManualTransactionModal';
import { ExportModal } from './components/ExportModal';
import { formatToman, toPersianDigits, getPersianDate } from './utils/persian';

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'transactions' | 'smart_query' | 'debts' | 'budgets' | 'recurring' | 'banks' | 'categories' | 'settings'
  >('dashboard');
  const [isVoiceOpen, setIsVoiceOpen] = useState<boolean>(false);
  const [isManualOpen, setIsManualOpen] = useState<boolean>(false);
  const [isDataManagementOpen, setIsDataManagementOpen] = useState<boolean>(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => !storage.hasCompletedOnboarding());
  const [isFeedbackOpen, setIsFeedbackOpen] = useState<boolean>(false);
  const [isChecklistOpen, setIsChecklistOpen] = useState<boolean>(false);
  const [userProfile, setUserProfile] = useState<UserProfile>(() => storage.getUserProfile());
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [manualInitialType, setManualInitialType] = useState<any>('expense');
  const [manualInitialBankId, setManualInitialBankId] = useState<string | undefined>(undefined);
  const [ttsEnabled, setTtsEnabled] = useState<boolean>(true);

  // Network State & Offline Queue
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // App Data State
  const [transactions, setTransactions] = useState<Transaction[]>(() => storage.getTransactions());
  const [banks, setBanks] = useState<Bank[]>(() => storage.getBanks());
  const [categories, setCategories] = useState<Category[]>(() => storage.getCategories());
  const [tags, setTags] = useState<Tag[]>(() => storage.getTags());
  const [debts, setDebts] = useState<Debt[]>(() => storage.getDebts());
  const [budgets, setBudgets] = useState<Budget[]>(() => storage.getBudgets());
  const [budgetStatuses, setBudgetStatuses] = useState<BudgetStatus[]>(() => storage.getBudgetStatuses());
  const [recurring, setRecurring] = useState<RecurringTransaction[]>(() => storage.getRecurringTransactions());
  const [stats, setStats] = useState<FinancialStats>(() => storage.getFinancialStats());

  // Listen to network status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      storage.syncOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Subscribe to storage changes
  useEffect(() => {
    const refreshData = () => {
      setTransactions(storage.getTransactions());
      setBanks(storage.getBanks());
      setCategories(storage.getCategories());
      setTags(storage.getTags());
      setDebts(storage.getDebts());
      setBudgets(storage.getBudgets());
      setBudgetStatuses(storage.getBudgetStatuses());
      setRecurring(storage.getRecurringTransactions());
      setStats(storage.getFinancialStats());
      setUserProfile(storage.getUserProfile());
    };

    const unsubscribe = storage.subscribe(refreshData);
    return () => unsubscribe();
  }, []);

  const handleToggleTts = () => {
    const next = !ttsEnabled;
    setTtsEnabled(next);
    speechService.setTtsEnabled(next);
  };

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await storage.syncOfflineQueue();
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResetData = () => {
    if (window.confirm('آیا مایل به بازنشانی داده‌ها به نمونه‌های پیش‌فرض فارسی هستید؟')) {
      storage.resetToSeeds();
      speechService.playChime('start');
    }
  };

  const handleOpenEdit = (tx: Transaction) => {
    setEditingTransaction(tx);
    setManualInitialType(tx.type);
    setManualInitialBankId(tx.bankId);
    setIsManualOpen(true);
  };

  const handleOpenAddManual = (type?: any, bankId?: string) => {
    setEditingTransaction(null);
    setManualInitialType(type || 'expense');
    setManualInitialBankId(bankId);
    setIsManualOpen(true);
  };

  const handleSaveManualTx = (txData: any) => {
    storage.saveTransaction(txData);
  };

  const handleDeleteTx = (id: string) => {
    storage.deleteTransaction(id);
  };

  const handleSaveBank = (bank: Bank) => {
    storage.saveBank(bank);
  };

  const handleDeleteBank = async (id: string): Promise<boolean> => {
    const res = await storage.deleteBank(id);
    if (!res) {
      alert('حداقل باید یک حساب بانکی در سامانه وجود داشته باشد.');
    }
    return res;
  };

  const handleSaveCategory = (cat: Category) => {
    storage.saveCategory(cat);
  };

  // Today's voice transaction count
  const todayStr = new Date().toISOString().split('T')[0];
  const todayVoiceCount = transactions.filter(
    (t) => t.date.startsWith(todayStr) && t.source === 'voice'
  ).length;

  const isDark = theme === 'dark';

  return (
    <div
      className={`w-full h-screen min-h-screen ${
        isDark ? 'bg-[#0F172A] text-slate-100' : 'bg-slate-50 text-slate-800'
      } flex flex-col md:flex-row-reverse overflow-hidden font-sans selection:bg-emerald-500/30 selection:text-emerald-200 transition-colors duration-200`}
      dir="rtl"
    >
      {/* Desktop Sleek Sidebar */}
      <aside
        className={`hidden md:flex w-72 ${
          isDark
            ? 'bg-[#1E293B]/60 border-slate-800 text-slate-200'
            : 'bg-white/85 border-slate-200 text-slate-700 shadow-sm'
        } border-r md:border-l md:border-r-0 flex-col p-6 shrink-0 backdrop-blur-md z-30 transition-colors duration-200 overflow-y-auto`}
      >
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3 mb-6 cursor-pointer" onClick={() => setActiveTab('dashboard')}>
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20 text-slate-950">
            <Wallet className="w-6 h-6 text-slate-950" />
          </div>
          <div>
            <h1 className={`text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>حسابیار</h1>
            <span className="text-[10px] text-emerald-500 font-bold">دستیار صوتی مالی</span>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 space-y-1.5">
          <button
            id="nav-tab-dashboard"
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              activeTab === 'dashboard'
                ? 'bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <LayoutDashboard className="w-5 h-5 shrink-0" />
            <span>داشبورد هوشمند</span>
          </button>

          <button
            id="nav-tab-transactions"
            onClick={() => setActiveTab('transactions')}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              activeTab === 'transactions'
                ? 'bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Receipt className="w-5 h-5 shrink-0" />
            <span>دفتر تراکنش‌ها</span>
          </button>

          <button
            id="nav-tab-debts"
            onClick={() => setActiveTab('debts')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              activeTab === 'debts'
                ? 'bg-amber-500/10 text-amber-500 font-bold border border-amber-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <HandCoins className="w-5 h-5 shrink-0 text-amber-500" />
              <span>بدهی و مطالبات</span>
            </div>
            {debts.filter(d => d.status !== 'paid').length > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold">
                {toPersianDigits(debts.filter(d => d.status !== 'paid').length)}
              </span>
            )}
          </button>

          <button
            id="nav-tab-budgets"
            onClick={() => setActiveTab('budgets')}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              activeTab === 'budgets'
                ? 'bg-blue-500/10 text-blue-500 font-bold border border-blue-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <div className="flex items-center gap-3.5">
              <PieIcon className="w-5 h-5 shrink-0 text-blue-500" />
              <span>بودجه‌بندی</span>
            </div>
            {budgetStatuses.filter(s => s.status === 'danger' || s.status === 'warning').length > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 font-bold">
                {toPersianDigits(budgetStatuses.filter(s => s.status === 'danger' || s.status === 'warning').length)}
              </span>
            )}
          </button>

          <button
            id="nav-tab-recurring"
            onClick={() => setActiveTab('recurring')}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              activeTab === 'recurring'
                ? 'bg-purple-500/10 text-purple-500 font-bold border border-purple-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Repeat className="w-5 h-5 shrink-0 text-purple-500" />
            <span>تراکنش‌های دوره‌ای</span>
          </button>

          <button
            id="nav-tab-smart-query"
            onClick={() => setActiveTab('smart_query')}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              activeTab === 'smart_query'
                ? 'bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-5 h-5 shrink-0 text-cyan-500" />
            <span>گزارشات تحلیلی AI</span>
          </button>

          <button
            id="nav-tab-banks"
            onClick={() => setActiveTab('banks')}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              activeTab === 'banks'
                ? 'bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Building2 className="w-5 h-5 shrink-0" />
            <span>بانک‌های من</span>
          </button>

          <button
            id="nav-tab-categories"
            onClick={() => setActiveTab('categories')}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              activeTab === 'categories'
                ? 'bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <TagIcon className="w-5 h-5 shrink-0" />
            <span>تگ‌ها و دسته‌ها</span>
          </button>

          <button
            id="nav-tab-settings"
            onClick={() => setActiveTab('settings')}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              activeTab === 'settings'
                ? 'bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/30'
                : isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Settings className="w-5 h-5 shrink-0 text-slate-400" />
            <div className="flex items-center justify-between flex-1">
              <span>تنظیمات و بتا</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono font-bold">
                {APP_VERSION}
              </span>
            </div>
          </button>

          {/* Dedicated Data Management / Backup Trigger in Sidebar */}
          <button
            id="nav-tab-backup"
            onClick={() => setIsDataManagementOpen(true)}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2.5 rounded-xl transition-all text-sm ${
              isDark
                ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Database className="w-5 h-5 shrink-0 text-emerald-500" />
            <span>پشتیبان‌گیری و خروجی</span>
          </button>

          {/* Quick Feedback Trigger */}
          <button
            id="nav-tab-feedback"
            onClick={() => setIsFeedbackOpen(true)}
            className={`w-full flex items-center gap-3.5 px-3.5 py-2 rounded-xl transition-all text-xs font-semibold ${
              isDark
                ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/20'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200'
            }`}
          >
            <MessageSquarePlus className="w-4 h-4 shrink-0 text-amber-500" />
            <span>گزارش باگ / بازخورد بتا</span>
          </button>
        </nav>

        {/* Global Theme Toggle & Audio Control Pill at Bottom of Sidebar */}
        <div className="mt-auto pt-4 space-y-3">
          {/* Quick Voice, Theme & Reset Action Bar */}
          <div className="grid grid-cols-3 gap-1.5 px-1">
            {/* Theme Toggle Button */}
            <button
              id="btn-sidebar-theme-toggle"
              onClick={toggleTheme}
              className={`p-2 rounded-xl border text-xs flex items-center justify-center gap-1 transition-all ${
                isDark
                  ? 'bg-slate-800/80 border-slate-700/60 text-amber-400 hover:text-amber-300 hover:bg-slate-800'
                  : 'bg-slate-100 border-slate-300 text-amber-600 hover:text-amber-700 hover:bg-slate-200'
              }`}
              title={isDark ? 'تغییر به حالت روشن (Light)' : 'تغییر به حالت تاریک (Dark)'}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="text-[10px] font-medium">{isDark ? 'روشن' : 'تاریک'}</span>
            </button>

            <button
              onClick={handleToggleTts}
              className={`p-2 rounded-xl border text-xs flex items-center justify-center gap-1 transition-all ${
                ttsEnabled
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                  : isDark
                  ? 'bg-slate-800/50 border-slate-700/50 text-slate-500 hover:text-slate-300'
                  : 'bg-slate-100 border-slate-300 text-slate-400 hover:text-slate-600'
              }`}
              title={ttsEnabled ? 'غیرفعال‌سازی خواندن صوتی' : 'فعال‌سازی خواندن صوتی'}
            >
              {ttsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="text-[10px] font-medium">{ttsEnabled ? 'صدا' : 'صامت'}</span>
            </button>

            <button
              onClick={handleResetData}
              title="بارگذاری داده‌های نمونه"
              className={`p-2 rounded-xl border text-xs flex items-center justify-center gap-1 transition-all ${
                isDark
                  ? 'bg-slate-800/50 border-slate-700/50 text-slate-400 hover:text-slate-200'
                  : 'bg-slate-100 border-slate-300 text-slate-500 hover:text-slate-800'
              }`}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="text-[10px] font-medium">ریست</span>
            </button>
          </div>

          {/* User Badge & Network Status */}
          <div
            onClick={() => setActiveTab('settings')}
            className={`p-3.5 rounded-2xl border flex items-center justify-between transition-colors cursor-pointer ${
              isDark
                ? 'bg-slate-800/40 border-slate-700/50 hover:bg-slate-800/70'
                : 'bg-slate-100/90 border-slate-200 hover:bg-slate-200/80'
            }`}
            title="کلیک برای باز کردن تنظیمات"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center font-bold text-slate-950 text-xs shadow-md">
                {userProfile.name ? userProfile.name.charAt(0) : 'ک'}
              </div>
              <div>
                <p className="text-[11px] text-emerald-500 font-semibold">کاربر بتا</p>
                <p className={`text-xs font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>{userProfile.name || 'کاربر حسابیار'}</p>
              </div>
            </div>
            
            <div className="flex items-center gap-1.5" title={isOnline ? 'سامانه متصل است' : 'حالت آفلاین (ذخیره محلی)'}>
              {isOnline ? (
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
              ) : (
                <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-500 font-bold flex items-center gap-1">
                  <WifiOff className="w-2.5 h-2.5" />
                  آفلاین
                </span>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={`flex-1 flex flex-col overflow-y-auto ${isDark ? 'bg-[#0F172A]' : 'bg-slate-50'} relative transition-colors duration-200`}>
        {/* Sleek Top Header Bar */}
        <header
          className={`px-5 sm:px-8 pt-6 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b ${
            isDark
              ? 'border-slate-800/70 bg-[#0F172A]/85'
              : 'border-slate-200/90 bg-white/85 shadow-xs'
          } backdrop-blur-md sticky top-0 z-20 transition-colors duration-200`}
        >
          <div className="flex items-center justify-between sm:justify-start gap-4">
            {/* Mobile Brand Logo */}
            <div className="flex md:hidden items-center gap-2 cursor-pointer" onClick={() => setActiveTab('dashboard')}>
              <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center text-slate-950 shadow-md">
                <Wallet className="w-4 h-4 text-slate-950" />
              </div>
              <span className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>حسابیار</span>
            </div>

            <div>
              <h2 className={`text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                <span>سلام، {userProfile.name || 'همراه گرامی'}</span>
                <span>👋</span>
              </h2>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {todayVoiceCount > 0
                  ? `امروز ${toPersianDigits(todayVoiceCount)} تراکنش صوتی ثبت کردی.`
                  : 'امروز تراکنش صوتی جدیدی ثبت نکرده‌اید.'}
              </p>
            </div>
          </div>

          {/* Quick Header Balance & Action */}
          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            {/* Beta Feedback Quick Header Button */}
            <button
              onClick={() => setIsFeedbackOpen(true)}
              title="ارسال بازخورد و گزارش باگ بتا"
              className={`p-2 sm:px-3 sm:py-2 rounded-2xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                isDark
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 hover:bg-amber-500/20'
                  : 'bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100 shadow-xs'
              }`}
            >
              <MessageSquarePlus className="w-4 h-4 text-amber-500" />
              <span className="hidden sm:inline">بازخورد بتا</span>
            </button>

            {/* Production Readiness Checklist Trigger */}
            <button
              onClick={() => setIsChecklistOpen(true)}
              title="مشاهده چک‌لیست آمادگی عملیاتی"
              className={`p-2 sm:px-3 sm:py-2 rounded-2xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                isDark
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 shadow-xs'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span className="hidden sm:inline">چک‌لیست Production</span>
            </button>

            {/* Offline sync trigger if online and syncing */}
            <button
              onClick={handleManualSync}
              title="همگام‌سازی ابری"
              className={`p-2 rounded-2xl border ${
                isDark ? 'bg-slate-800/60 border-slate-700/60 text-slate-400 hover:text-slate-200' : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 shadow-xs'
              } transition-colors flex items-center gap-1.5 text-xs`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-emerald-500' : ''}`} />
              <span className="hidden lg:inline text-[11px] font-medium">{isOnline ? 'آنلاین' : 'آفلاین'}</span>
            </button>

            <div
              onClick={() => setActiveTab('banks')}
              className={`cursor-pointer px-4 py-2 rounded-2xl border ${
                isDark
                  ? 'bg-slate-800/60 border-slate-700/60 hover:bg-slate-800'
                  : 'bg-white border-slate-200 hover:bg-slate-50 shadow-xs'
              } flex items-center gap-2.5 transition-all`}
            >
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
              <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>موجودی نقد:</span>
              <span className="font-extrabold text-sm text-emerald-500 tracking-tight">
                {formatToman(stats.totalBalance)}
              </span>
            </div>

            <button
              id="btn-header-voice-cta"
              onClick={() => setIsVoiceOpen(true)}
              className="hidden sm:flex px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 transition-all items-center gap-2 active:scale-95"
            >
              <Mic className="w-4 h-4 text-slate-950" />
              <span>ثبت هزینه</span>
            </button>
          </div>
        </header>

        {/* View Component Wrapper */}
        <main className="flex-1 p-5 sm:p-8 max-w-7xl w-full mx-auto pb-24 md:pb-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              stats={stats}
              transactions={transactions}
              banks={banks}
              categories={categories}
              onOpenVoice={() => setIsVoiceOpen(true)}
              onOpenSmartQuery={() => setActiveTab('smart_query')}
              onSelectTransaction={(tx) => handleOpenEdit(tx)}
              onNavigateToTab={(tab) => setActiveTab(tab as any)}
              onOpenManualModal={handleOpenAddManual}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              banks={banks}
              categories={categories}
              tags={tags}
              onOpenVoice={() => setIsVoiceOpen(true)}
              onOpenManualModal={handleOpenAddManual}
              onEditTransaction={handleOpenEdit}
              onDeleteTransaction={handleDeleteTx}
            />
          )}

          {activeTab === 'debts' && (
            <DebtsView
              debts={debts}
              banks={banks}
              onDebtUpdated={() => {
                setDebts(storage.getDebts());
                setStats(storage.getFinancialStats());
              }}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              budgets={budgets}
              categories={categories}
              budgetStatuses={budgetStatuses}
              onBudgetUpdated={() => {
                setBudgets(storage.getBudgets());
                setBudgetStatuses(storage.getBudgetStatuses());
                setStats(storage.getFinancialStats());
              }}
            />
          )}

          {activeTab === 'recurring' && (
            <RecurringView
              recurringTransactions={recurring}
              banks={banks}
              categories={categories}
              onRecurringUpdated={() => {
                setRecurring(storage.getRecurringTransactions());
                setStats(storage.getFinancialStats());
              }}
            />
          )}

          {activeTab === 'smart_query' && (
            <SmartReportView
              transactions={transactions}
              banks={banks}
              categories={categories}
              onSelectTransaction={(tx) => handleOpenEdit(tx)}
            />
          )}

          {activeTab === 'banks' && (
            <BanksView
              banks={banks}
              transactions={transactions}
              onSaveBank={handleSaveBank}
              onDeleteBank={handleDeleteBank}
            />
          )}

          {activeTab === 'categories' && (
            <CategoriesView
              categories={categories}
              tags={tags}
              transactions={transactions}
              onSaveCategory={handleSaveCategory}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              onOpenOnboarding={() => setIsOnboardingOpen(true)}
              onOpenFeedback={() => setIsFeedbackOpen(true)}
              onOpenChecklist={() => setIsChecklistOpen(true)}
              onOpenBackup={() => setIsDataManagementOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar with Floating Voice Button */}
      <div
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 ${
          isDark ? 'bg-[#0F172A]/95 border-slate-800' : 'bg-white/95 border-slate-200 shadow-lg'
        } backdrop-blur-lg border-t px-2 py-2 transition-colors duration-200`}
      >
        <div className="flex items-center justify-around relative">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center gap-1 text-[10px] font-medium transition-all ${
              activeTab === 'dashboard'
                ? 'text-emerald-500 font-bold'
                : isDark
                ? 'text-slate-400'
                : 'text-slate-500'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>داشبورد</span>
          </button>

          <button
            onClick={() => setActiveTab('transactions')}
            className={`flex flex-col items-center gap-1 text-[10px] font-medium transition-all ${
              activeTab === 'transactions'
                ? 'text-emerald-500 font-bold'
                : isDark
                ? 'text-slate-400'
                : 'text-slate-500'
            }`}
          >
            <Receipt className="w-4 h-4" />
            <span>تراکنش‌ها</span>
          </button>

          <button
            onClick={() => setActiveTab('debts')}
            className={`flex flex-col items-center gap-1 text-[10px] font-medium transition-all ${
              activeTab === 'debts'
                ? 'text-amber-500 font-bold'
                : isDark
                ? 'text-slate-400'
                : 'text-slate-500'
            }`}
          >
            <HandCoins className="w-4 h-4" />
            <span>بدهی‌ها</span>
          </button>

          {/* Central Floating Voice Button */}
          <div className="relative -top-5">
            <button
              onClick={() => setIsVoiceOpen(true)}
              className={`w-13 h-13 rounded-full bg-emerald-500 text-slate-950 p-3 shadow-lg shadow-emerald-500/40 flex items-center justify-center border-4 ${
                isDark ? 'border-[#0F172A]' : 'border-slate-50'
              } active:scale-95 transition-all`}
            >
              <Mic className="w-6 h-6 text-slate-950" />
            </button>
          </div>

          <button
            onClick={() => setActiveTab('budgets')}
            className={`flex flex-col items-center gap-1 text-[10px] font-medium transition-all ${
              activeTab === 'budgets'
                ? 'text-blue-500 font-bold'
                : isDark
                ? 'text-slate-400'
                : 'text-slate-500'
            }`}
          >
            <PieIcon className="w-4 h-4" />
            <span>بودجه</span>
          </button>

          <button
            onClick={() => setActiveTab('smart_query')}
            className={`flex flex-col items-center gap-1 text-[10px] font-medium transition-all ${
              activeTab === 'smart_query'
                ? 'text-cyan-500 font-bold'
                : isDark
                ? 'text-slate-400'
                : 'text-slate-500'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>گزارش AI</span>
          </button>
        </div>
      </div>

      {/* Voice Expense Recorder Modal */}
      <VoiceModal
        isOpen={isVoiceOpen}
        onClose={() => setIsVoiceOpen(false)}
        onTransactionSaved={(tx) => {
          // Transaction created successfully
        }}
      />

      {/* Manual / Edit Transaction Modal */}
      <ManualTransactionModal
        isOpen={isManualOpen}
        onClose={() => {
          setIsManualOpen(false);
          setEditingTransaction(null);
          setManualInitialType('expense');
          setManualInitialBankId(undefined);
        }}
        onSave={handleSaveManualTx}
        editingTransaction={editingTransaction}
        banks={banks}
        categories={categories}
        initialType={manualInitialType}
        initialBankId={manualInitialBankId}
      />

      {/* Full Data Management & Backup Modal */}
      <ExportModal
        isOpen={isDataManagementOpen}
        onClose={() => setIsDataManagementOpen(false)}
        filteredTransactions={transactions}
        allTransactions={transactions}
        initialTab="backup"
      />

      {/* Beta Feedback & Bug Reporting Modal */}
      <BetaFeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
      />

      {/* First-Time & Replay Onboarding Modal */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onComplete={() => {
          setIsOnboardingOpen(false);
          setUserProfile(storage.getUserProfile());
          setBanks(storage.getBanks());
        }}
      />

      {/* Production Readiness Diagnostics Modal */}
      {isChecklistOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto my-auto rounded-3xl">
            <ProductionChecklistView
              onBack={() => setIsChecklistOpen(false)}
              onOpenFeedback={() => {
                setIsChecklistOpen(false);
                setIsFeedbackOpen(true);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
