import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  Filter,
  ArrowUpDown,
  Plus,
  Trash2,
  Edit3,
  Mic,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  Building2,
  Folder,
  Tag as TagIcon,
  X,
  Check,
  AlertTriangle,
  SlidersHorizontal,
  FileSpreadsheet,
  Download,
  RotateCcw,
  History,
  ShieldCheck,
  Play,
  CheckCircle2,
  XCircle,
  Database,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Clock,
  Layers,
  ArrowRightLeft,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Transaction, Bank, Category, Tag, TransactionFilter, AuditLog, TestingScenarioResult } from '../types';
import { formatToman, toPersianDigits, getRelativePersianTime, getPersianDate } from '../utils/persian';
import { speechService } from '../services/speech';
import { ExportModal } from './ExportModal';
import { exportToExcel } from '../utils/export';
import { storage } from '../services/storage';
import { runFinancialIntegrityTests } from '../services/integrityTest';

interface TransactionsViewProps {
  transactions: Transaction[];
  banks: Bank[];
  categories: Category[];
  tags: Tag[];
  onOpenVoice: () => void;
  onOpenManualModal: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  banks,
  categories,
  tags,
  onOpenVoice,
  onOpenManualModal,
  onEditTransaction,
  onDeleteTransaction,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Sub-tabs
  const [activeTab, setActiveTab] = useState<'active' | 'recycle_bin' | 'audit_log' | 'integrity_test'>('active');

  // Filters
  const [filter, setFilter] = useState<TransactionFilter>({
    search: '',
    bankId: 'all',
    categoryId: 'all',
    tag: 'all',
    type: 'all',
    startDate: '',
    endDate: '',
    minAmount: undefined,
    maxAmount: undefined,
    sortBy: 'date_desc',
  });

  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportModalInitialTab, setExportModalInitialTab] = useState<'export' | 'backup' | 'import'>('export');

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const pageSize = 15;

  // Recycle Bin & Audit states
  const [deletedTransactions, setDeletedTransactions] = useState<Transaction[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [auditFilterAction, setAuditFilterAction] = useState<string>('all');

  // Integrity Test Suite states
  const [testResults, setTestResults] = useState<TestingScenarioResult[]>([]);
  const [isRunningTests, setIsRunningTests] = useState<boolean>(false);

  // Sync auxiliary data
  useEffect(() => {
    setDeletedTransactions(storage.getDeletedTransactions());
    setAuditLogs(storage.getAuditLogs());
  }, [transactions, activeTab]);

  // Handle Voice Search
  const handleVoiceSearch = () => {
    speechService.listen({
      onResult: (transcript) => {
        setFilter((prev) => ({ ...prev, search: transcript }));
      },
      onError: (err) => console.warn('Voice search error:', err),
    });
  };

  // Filtered Active Transactions
  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (tx.isDeleted) return false;
        // Search
        if (filter.search) {
          const q = filter.search.toLowerCase();
          const matchesDesc = tx.description?.toLowerCase().includes(q);
          const matchesCat = tx.categoryName?.toLowerCase().includes(q);
          const matchesBank = tx.bankName?.toLowerCase().includes(q);
          const matchesTags = tx.tags?.some((t) => t.toLowerCase().includes(q));
          const matchesProject = tx.project?.toLowerCase().includes(q);
          const matchesMerchant = tx.merchant?.toLowerCase().includes(q);
          const matchesPerson = tx.personName?.toLowerCase().includes(q);
          if (!matchesDesc && !matchesCat && !matchesBank && !matchesTags && !matchesProject && !matchesMerchant && !matchesPerson) {
            return false;
          }
        }

        // Type
        if (filter.type !== 'all' && tx.type !== filter.type) return false;

        // Bank
        if (filter.bankId !== 'all' && tx.bankId !== filter.bankId) return false;

        // Category
        if (filter.categoryId !== 'all' && tx.categoryId !== filter.categoryId) return false;

        // Tag
        if (filter.tag !== 'all' && !tx.tags?.includes(filter.tag)) return false;

        // Amount range
        if (filter.minAmount !== undefined && filter.minAmount > 0 && tx.amount < filter.minAmount) {
          return false;
        }
        if (filter.maxAmount !== undefined && filter.maxAmount > 0 && tx.amount > filter.maxAmount) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (filter.sortBy === 'amount_desc') return b.amount - a.amount;
        if (filter.sortBy === 'amount_asc') return a.amount - b.amount;
        if (filter.sortBy === 'date_asc') return new Date(a.date || a.createdAt).getTime() - new Date(b.date || b.createdAt).getTime();
        return new Date(b.date || b.createdAt).getTime() - new Date(a.date || a.createdAt).getTime();
      });
  }, [transactions, filter]);

  // Paginated Slices
  const totalPages = Math.ceil(filteredTransactions.length / pageSize) || 1;
  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredTransactions.slice(start, start + pageSize);
  }, [filteredTransactions, currentPage, pageSize]);

  // Filtered Audit Logs
  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      if (auditFilterAction !== 'all' && log.action !== auditFilterAction) return false;
      if (auditSearch) {
        const q = auditSearch.toLowerCase();
        const matchesTitle = log.title?.toLowerCase().includes(q);
        const matchesDetails = log.details?.toLowerCase().includes(q);
        const matchesEntity = log.entityType?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesDetails && !matchesEntity) return false;
      }
      return true;
    });
  }, [auditLogs, auditFilterAction, auditSearch]);

  // Restore Transaction
  const handleRestore = async (id: string) => {
    await storage.restoreTransaction(id);
    setDeletedTransactions(storage.getDeletedTransactions());
  };

  // Permanent Delete
  const handlePermanentDelete = async (id: string) => {
    await storage.deleteTransaction(id, true);
    setDeletedTransactions(storage.getDeletedTransactions());
  };

  // Empty Recycle Bin
  const handleEmptyRecycleBin = async () => {
    if (window.confirm('آیا از حذف دائمی تمام موارد سطل زباله اطمینان دارید؟')) {
      await storage.emptyRecycleBin();
      setDeletedTransactions([]);
    }
  };

  // Run Integrity Tests
  const handleRunTests = async () => {
    setIsRunningTests(true);
    try {
      const res = await runFinancialIntegrityTests();
      setTestResults(res);
    } finally {
      setIsRunningTests(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Sub-Tab Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className={`text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
            دفتر کل و مدیریت تراکنش‌ها
          </h2>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            ثبت، پایش، بازیابی، سوابق حسابرسی و بررسی تمامیت مالی
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto pb-1">
          <button
            onClick={() => {
              setExportModalInitialTab('export');
              setIsExportModalOpen(true);
            }}
            className={`px-3 py-2 rounded-2xl text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
              isDark
                ? 'bg-slate-800/80 border-slate-700/80 text-slate-300 hover:bg-slate-800'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-sm'
            }`}
          >
            <Download className="w-3.5 h-3.5 text-emerald-500" />
            <span>خروجی / پشتیبان</span>
          </button>

          <button
            onClick={onOpenVoice}
            className="px-3.5 py-2 rounded-2xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-lg shadow-indigo-500/20 transition-all"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>ثبت صوتی</span>
          </button>

          <button
            onClick={onOpenManualModal}
            className={`px-3.5 py-2 rounded-2xl text-xs font-bold border flex items-center gap-1.5 transition-colors ${
              isDark
                ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                : 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800 shadow-sm'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>ثبت دستی</span>
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className={`flex p-1 rounded-2xl ${isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200'} border gap-1 overflow-x-auto`}>
        {[
          { id: 'active', label: `تراکنش‌های جاری (${toPersianDigits(transactions.length)})`, icon: Layers },
          { id: 'recycle_bin', label: `سطل زباله (${toPersianDigits(deletedTransactions.length)})`, icon: Trash2 },
          { id: 'audit_log', label: `لاگ حسابرسی (${toPersianDigits(auditLogs.length)})`, icon: History },
          { id: 'integrity_test', label: 'آزمایشگاه صحت مالی', icon: ShieldCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                setCurrentPage(1);
              }}
              className={`flex items-center gap-2 py-2 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-md'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================= TAB 1: ACTIVE TRANSACTIONS ================= */}
      {activeTab === 'active' && (
        <div className="space-y-4">
          {/* Search & Quick Filter Bar */}
          <div className="flex flex-col md:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className={`absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
              <input
                type="text"
                value={filter.search}
                onChange={(e) => setFilter((prev) => ({ ...prev, search: e.target.value }))}
                placeholder="جستجو در شرح، دسته‌بندی، بانک، پروژه، تگ یا شخص..."
                className={`w-full py-2.5 pr-10 pl-10 rounded-2xl border text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-white placeholder-slate-500 focus:border-indigo-500'
                    : 'bg-white border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-500 shadow-sm'
                } focus:outline-none`}
              />
              <button
                onClick={handleVoiceSearch}
                title="جستجوی صوتی"
                className={`absolute left-3 top-1/2 -translate-y-1/2 p-1 rounded-lg ${
                  isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                }`}
              >
                <Mic className="w-3.5 h-3.5 text-indigo-500" />
              </button>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <select
                value={filter.type}
                onChange={(e) => setFilter((prev) => ({ ...prev, type: e.target.value as any }))}
                className={`py-2.5 px-3 rounded-2xl border text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-200'
                    : 'bg-white border-slate-200 text-slate-700 shadow-sm'
                } focus:outline-none`}
              >
                <option value="all">همه انواع تراکنش</option>
                <option value="expense">هزینه‌ها</option>
                <option value="income">درآمدها</option>
                <option value="transfer">انتقال بین‌حسابی</option>
                <option value="debt_payment">پرداخت بدهی</option>
                <option value="debt_receivable">وصول مطالبات</option>
              </select>

              <button
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className={`px-3 py-2.5 rounded-2xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  showAdvancedFilters
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-300'
                    : 'bg-white border-slate-200 text-slate-700 shadow-sm'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>فیلتر پیشرفته</span>
              </button>
            </div>
          </div>

          {/* Advanced Filter Drawer */}
          {showAdvancedFilters && (
            <div className={`p-4 rounded-3xl border ${isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200 shadow-sm'} grid grid-cols-2 sm:grid-cols-4 gap-3 animate-in fade-in`}>
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">بانک / حساب</label>
                <select
                  value={filter.bankId}
                  onChange={(e) => setFilter((p) => ({ ...p, bankId: e.target.value }))}
                  className={`w-full py-1.5 px-2.5 rounded-xl border text-xs ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="all">همه بانک‌ها</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">دسته‌بندی</label>
                <select
                  value={filter.categoryId}
                  onChange={(e) => setFilter((p) => ({ ...p, categoryId: e.target.value }))}
                  className={`w-full py-1.5 px-2.5 rounded-xl border text-xs ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="all">همه دسته‌ها</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">برچسب / پروژه</label>
                <select
                  value={filter.tag}
                  onChange={(e) => setFilter((p) => ({ ...p, tag: e.target.value }))}
                  className={`w-full py-1.5 px-2.5 rounded-xl border text-xs ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="all">همه برچسب‌ها</option>
                  {tags.map((t) => (
                    <option key={t.id} value={t.name}>
                      #{t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">مرتب‌سازی</label>
                <select
                  value={filter.sortBy}
                  onChange={(e) => setFilter((p) => ({ ...p, sortBy: e.target.value as any }))}
                  className={`w-full py-1.5 px-2.5 rounded-xl border text-xs ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="date_desc">جدیدترین تاریخ</option>
                  <option value="date_asc">قدیمی‌ترین تاریخ</option>
                  <option value="amount_desc">بیشترین مبلغ</option>
                  <option value="amount_asc">کمترین مبلغ</option>
                </select>
              </div>
            </div>
          )}

          {/* Transactions List */}
          <div className="space-y-2.5">
            {paginatedTransactions.length === 0 ? (
              <div className={`p-12 text-center rounded-3xl border ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-slate-200'}`}>
                <FileSpreadsheet className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                <p className="text-sm font-bold">هیچ تراکنشی با شرایط انتخابی یافت نشد.</p>
                <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  می‌توانید فیلترها را ریست کنید یا تراکنش جدیدی ثبت نمایید.
                </p>
              </div>
            ) : (
              paginatedTransactions.map((tx) => {
                const isExpense = tx.type === 'expense';
                const isIncome = tx.type === 'income';
                const isTransfer = tx.type === 'transfer';
                const isDebtPay = tx.type === 'debt_payment';
                const isDebtRec = tx.type === 'debt_receivable';

                return (
                  <div
                    key={tx.id}
                    className={`p-4 rounded-3xl border transition-all ${
                      isDark
                        ? 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700'
                        : 'bg-white border-slate-200 hover:border-slate-300 shadow-sm'
                    } flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                          isExpense
                            ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                            : isIncome
                            ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                            : isTransfer
                            ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                            : isDebtPay
                            ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                            : 'bg-cyan-500/10 text-cyan-500 border border-cyan-500/20'
                        }`}
                      >
                        {isExpense && <ArrowDownLeft className="w-5 h-5" />}
                        {isIncome && <ArrowUpRight className="w-5 h-5" />}
                        {isTransfer && <ArrowRightLeft className="w-5 h-5" />}
                        {(isDebtPay || isDebtRec) && <Building2 className="w-5 h-5" />}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-xs">{tx.description}</h4>
                          {tx.source === 'voice' && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 font-medium">
                              صوتی
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <span>{tx.bankName}</span>
                          {tx.toBankName && <span>به {tx.toBankName}</span>}
                          <span>•</span>
                          <span>{tx.categoryName}</span>
                          {tx.project && (
                            <>
                              <span>•</span>
                              <span className="text-indigo-400">پروژه: {tx.project}</span>
                            </>
                          )}
                          <span>•</span>
                          <span>{getRelativePersianTime(tx.date || tx.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/40">
                      <div className="text-left">
                        <span
                          className={`font-black text-sm ${
                            isExpense
                              ? 'text-rose-500'
                              : isIncome
                              ? 'text-emerald-500'
                              : isTransfer
                              ? 'text-blue-500'
                              : isDebtPay
                              ? 'text-amber-500'
                              : 'text-cyan-500'
                          }`}
                        >
                          {isExpense ? '- ' : isIncome ? '+ ' : ''}
                          {formatToman(tx.amount)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => onEditTransaction(tx)}
                          title="ویرایش امن"
                          className={`p-1.5 rounded-xl ${
                            isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
                          } transition-colors`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onDeleteTransaction(tx.id)}
                          title="انتقال به سطل زباله (Soft Delete)"
                          className={`p-1.5 rounded-xl ${
                            isDark ? 'hover:bg-rose-950/40 text-rose-400' : 'hover:bg-rose-50 text-rose-500'
                          } transition-colors`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs">
              <span className="text-slate-400">
                صفحه {toPersianDigits(currentPage)} از {toPersianDigits(totalPages)} ({toPersianDigits(filteredTransactions.length)} تراکنش)
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-2 rounded-xl border border-slate-700/50 disabled:opacity-30 disabled:pointer-events-none"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-2 rounded-xl border border-slate-700/50 disabled:opacity-30 disabled:pointer-events-none"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: RECYCLE BIN (SOFT DELETED) ================= */}
      {activeTab === 'recycle_bin' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-3xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>
                تراکنش‌های موجود در سطل زباله از مانده حساب‌ها و محاسبات سود/زیان خارج شده‌اند اما قابل بازیابی آنی هستند.
              </span>
            </div>
            {deletedTransactions.length > 0 && (
              <button
                onClick={handleEmptyRecycleBin}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>تخلیه کامل سطل زباله</span>
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {deletedTransactions.length === 0 ? (
              <div className={`p-12 text-center rounded-3xl border ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-slate-200'}`}>
                <Trash2 className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                <p className="text-sm font-bold">سطل زباله خالی است.</p>
                <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  هیچ تراکنش حذف‌شده‌ای در سیستم وجود ندارد.
                </p>
              </div>
            ) : (
              deletedTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className={`p-4 rounded-3xl border ${
                    isDark ? 'bg-slate-900/40 border-slate-800/80' : 'bg-white border-slate-200'
                  } flex flex-col sm:flex-row sm:items-center justify-between gap-3 opacity-80 hover:opacity-100 transition-all`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="line-through text-xs font-bold">{tx.description}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-500 font-bold">
                        حذف شده
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center gap-2">
                      <span>{tx.bankName}</span>
                      <span>•</span>
                      <span>{formatToman(tx.amount)}</span>
                      <span>•</span>
                      <span>تاریخ حذف: {getRelativePersianTime(tx.deletedAt || tx.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRestore(tx.id)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>بازیابی به حساب</span>
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(tx.id)}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 font-semibold text-xs border border-rose-500/20 transition-colors"
                    >
                      حذف قطعی
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 3: AUDIT TRAIL ================= */}
      {activeTab === 'audit_log' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-3">
            <div className="relative flex-1 w-full">
              <Search className={`absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="جستجو در لاگ‌های حسابرسی و شرح رویدادها..."
                className={`w-full py-2.5 pr-10 pl-4 rounded-2xl border text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-white placeholder-slate-500'
                    : 'bg-white border-slate-200 text-slate-900'
                } focus:outline-none`}
              />
            </div>

            <select
              value={auditFilterAction}
              onChange={(e) => setAuditFilterAction(e.target.value)}
              className={`py-2.5 px-3 rounded-2xl border text-xs font-medium transition-colors ${
                isDark ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-white border-slate-200 text-slate-700'
              } focus:outline-none`}
            >
              <option value="all">همه عملیات‌ها</option>
              <option value="CREATE">ایجاد (CREATE)</option>
              <option value="UPDATE">ویرایش (UPDATE)</option>
              <option value="DELETE">حذف (DELETE)</option>
              <option value="RESTORE">بازیابی (RESTORE)</option>
              <option value="IMPORT">ورود داده (IMPORT)</option>
            </select>
          </div>

          <div className="space-y-2">
            {filteredAuditLogs.length === 0 ? (
              <div className={`p-12 text-center rounded-3xl border ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-slate-200'}`}>
                <History className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                <p className="text-sm font-bold">هیچ لاگی یافت نشد.</p>
              </div>
            ) : (
              filteredAuditLogs.map((log) => {
                const isCreate = log.action === 'CREATE';
                const isUpdate = log.action === 'UPDATE';
                const isDelete = log.action === 'DELETE';
                const isRestore = log.action === 'RESTORE';

                return (
                  <div
                    key={log.id}
                    className={`p-3.5 rounded-2xl border ${
                      isDark ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'
                    } flex items-center justify-between text-xs`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            isCreate
                              ? 'bg-emerald-500/10 text-emerald-500'
                              : isUpdate
                              ? 'bg-blue-500/10 text-blue-500'
                              : isDelete
                              ? 'bg-rose-500/10 text-rose-500'
                              : 'bg-indigo-500/10 text-indigo-400'
                          }`}
                        >
                          {log.action}
                        </span>
                        <span className="font-bold">{log.title}</span>
                      </div>
                      {log.details && <p className="text-[11px] text-slate-400">{log.details}</p>}
                    </div>

                    <div className="text-left text-[11px] text-slate-400 font-mono">
                      {getRelativePersianTime(log.timestamp)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 4: FINANCIAL INTEGRITY LAB ================= */}
      {activeTab === 'integrity_test' && (
        <div className="space-y-5">
          <div className={`p-5 rounded-3xl border ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'} space-y-3`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">آزمایشگاه تمامیت داده‌ها و سناریوهای مالی حسابیار</h3>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    تست خودکار و بلادرنگ عدم تاثیر انتقال بر ارزش کل دارایی، بازگشت موجودی در سطل زباله و دقت موتور تکرار
                  </p>
                </div>
              </div>

              <button
                onClick={handleRunTests}
                disabled={isRunningTests}
                className="px-4 py-2 rounded-2xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md flex items-center gap-2 transition-all disabled:opacity-50"
              >
                <Play className={`w-3.5 h-3.5 ${isRunningTests ? 'animate-spin' : ''}`} />
                <span>{isRunningTests ? 'در حال اجرای تست‌ها...' : 'اجرای سناریوهای آزمون'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {testResults.length === 0 ? (
              <div className={`p-10 text-center rounded-3xl border ${isDark ? 'bg-slate-900/40 border-slate-800' : 'bg-white border-slate-200'}`}>
                <ShieldCheck className="w-10 h-10 mx-auto text-indigo-400 mb-2 opacity-50" />
                <p className="text-sm font-bold">برای ارزیابی صحت محاسبات مالی، روی دکمه «اجرای سناریوهای آزمون» کلیک کنید.</p>
              </div>
            ) : (
              testResults.map((result) => {
                const isPassed = result.status === 'passed';
                return (
                  <div
                    key={result.id}
                    className={`p-4 rounded-3xl border ${
                      isPassed
                        ? isDark
                          ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                          : 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                        : isDark
                        ? 'bg-rose-950/20 border-rose-500/30 text-rose-300'
                        : 'bg-rose-50/80 border-rose-200 text-rose-900'
                    } space-y-2`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-bold text-xs">
                        {isPassed ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <XCircle className="w-4 h-4 text-rose-500" />}
                        <span>{result.title}</span>
                      </div>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isPassed ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                        {isPassed ? 'قبول (PASSED)' : 'مردود (FAILED)'}
                      </span>
                    </div>
                    <p className="text-[11px] opacity-90">{result.message}</p>
                    {result.details && <p className="text-[10px] opacity-75">{result.details}</p>}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Export / Backup / Import Modal */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        filteredTransactions={filteredTransactions}
        allTransactions={transactions}
        initialTab={exportModalInitialTab}
      />
    </div>
  );
};
