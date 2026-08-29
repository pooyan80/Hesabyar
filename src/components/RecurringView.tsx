import React, { useState } from 'react';
import {
  Repeat,
  Plus,
  Sparkles,
  CheckCircle2,
  Calendar,
  CreditCard,
  Trash2,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Zap,
  Info
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { RecurringTransaction, Bank, Category } from '../types';
import { storageService } from '../services/storage';
import { formatToman, toPersianDigits, getPersianDate } from '../utils/persian';

interface RecurringViewProps {
  recurringTransactions: RecurringTransaction[];
  banks: Bank[];
  categories: Category[];
  onRecurringUpdated?: () => void;
}

export const RecurringView: React.FC<RecurringViewProps> = ({
  recurringTransactions,
  banks,
  categories,
  onRecurringUpdated,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formType, setFormType] = useState<'expense' | 'income'>('expense');
  const [formFrequency, setFormFrequency] = useState<'monthly' | 'weekly' | 'daily'>('monthly');
  const [formDayOfMonth, setFormDayOfMonth] = useState('1');
  const [formBankId, setFormBankId] = useState(banks[0]?.id || '');
  const [formCategoryId, setFormCategoryId] = useState(categories[0]?.id || '');

  // Detect patterns
  const detectedSuggestions = storageService.detectRecurringExpenses();

  const handleOpenCreate = () => {
    setFormTitle('');
    setFormAmount('');
    setFormType('expense');
    setFormFrequency('monthly');
    setFormDayOfMonth('1');
    setFormBankId(banks[0]?.id || '');
    setFormCategoryId(categories[0]?.id || '');
    setIsCreateModalOpen(true);
  };

  const handleApplySuggestion = async (sug: typeof detectedSuggestions[0]) => {
    const bank = banks.find((b) => b.name === sug.bankName) || banks[0];
    const cat = categories.find((c) => c.name === sug.categoryName) || categories[0];

    await storageService.saveRecurringTransaction({
      title: sug.title,
      amount: sug.amount,
      type: 'expense',
      frequency: sug.frequency,
      dayOfMonth: 1,
      bankId: bank?.id,
      bankName: bank?.name,
      categoryId: cat?.id,
      categoryName: cat?.name,
      isActive: true,
    });

    onRecurringUpdated?.();
  };

  const handleSaveRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseInt(formAmount.replace(/,/g, ''), 10);
    const numDay = parseInt(formDayOfMonth, 10) || 1;
    if (!formTitle.trim() || isNaN(numAmount) || numAmount <= 0) return;

    const bank = banks.find((b) => b.id === formBankId);
    const cat = categories.find((c) => c.id === formCategoryId);

    await storageService.saveRecurringTransaction({
      title: formTitle.trim(),
      amount: numAmount,
      type: formType,
      frequency: formFrequency,
      dayOfMonth: formFrequency === 'monthly' ? numDay : undefined,
      bankId: bank?.id,
      bankName: bank?.name,
      categoryId: cat?.id,
      categoryName: cat?.name,
      isActive: true,
    });

    setIsCreateModalOpen(false);
    onRecurringUpdated?.();
  };

  const handleDelete = async (id: string) => {
    if (window.confirm('آیا از حذف این تراکنش دوره‌ای اطمینان دارید؟')) {
      await storageService.deleteRecurringTransaction(id);
      onRecurringUpdated?.();
    }
  };

  const totalMonthlyRecurringExpense = recurringTransactions
    .filter((r) => r.isActive && r.type === 'expense' && r.frequency === 'monthly')
    .reduce((sum, r) => sum + r.amount, 0);

  const totalMonthlyRecurringIncome = recurringTransactions
    .filter((r) => r.isActive && r.type === 'income' && r.frequency === 'monthly')
    .reduce((sum, r) => sum + r.amount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">تراکنش‌های دوره‌ای و تکرارشونده</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            مدیریت هزینه‌های ثابت، اجاره، حقوق، قبوض و کشف هوشمند الگوهای تکراری مخارج شما
          </p>
        </div>
        <button
          id="btn-add-recurring"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          <span>افزودن تراکنش دوره‌ای</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className={`p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-200/80 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">مجموع هزینه‌های ثابت ماهانه</span>
            <div className="w-9 h-9 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-red-500">
              {formatToman(totalMonthlyRecurringExpense)}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            مخارج الزامی و ثابت ماه (شامل اجاره، قبوض، اینترنت و...)
          </p>
        </div>

        <div className={`p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-200/80 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">مجموع درآمد‌های ثابت ماهانه</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-emerald-500">
              {formatToman(totalMonthlyRecurringIncome)}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            درآمدهای ثابت پیش‌بینی شده (حقوق ماهانه، سود ثابت و...)
          </p>
        </div>
      </div>

      {/* AI Smart Suggestions for Detected Recurring Expenses */}
      {detectedSuggestions.length > 0 && (
        <div className={`p-5 rounded-2xl border ${
          isDark ? 'bg-indigo-950/30 border-indigo-800/50' : 'bg-indigo-50/70 border-indigo-200'
        }`}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/20 text-indigo-500 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm text-indigo-900 dark:text-indigo-200">
              پیشنهاد هوش مصنوعی: تراکنش‌های تکراری شناسایی شده در تاریخچه شما
            </h3>
          </div>
          <p className="text-xs text-indigo-700 dark:text-indigo-300 mb-4">
            الگوهای زیر چندین بار تکرار شده‌اند؛ با یک کلیک آنها را به فهرست تراکنش‌های دوره‌ای خود اضافه کنید:
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {detectedSuggestions.map((sug, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                  isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-indigo-100 shadow-sm'
                }`}
              >
                <div>
                  <h4 className="font-bold text-xs">{sug.title}</h4>
                  <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-1">
                    <span>{formatToman(sug.amount)}</span>
                    <span>•</span>
                    <span>تکرار: {toPersianDigits(sug.occurrences)} بار</span>
                  </div>
                </div>
                <button
                  onClick={() => handleApplySuggestion(sug)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-all"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>ثبت در دوره‌ای</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recurring Transactions List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {recurringTransactions.length === 0 ? (
          <div className={`col-span-full py-16 text-center rounded-2xl border ${
            isDark ? 'bg-slate-800/40 border-slate-700' : 'bg-white border-slate-200'
          }`}>
            <Repeat className="w-12 h-12 mx-auto text-slate-400 mb-3 opacity-60" />
            <h3 className="text-base font-semibold">هیچ تراکنش دوره‌ای ثبت نشده است</h3>
            <p className="text-xs text-slate-500 mt-1">با ثبت مخارج دوره‌ای، مدیریت جریان نقدینگی و برنامه‌ریزی ماهانه دقیق‌تری داشته باشید.</p>
          </div>
        ) : (
          recurringTransactions.map((rec) => {
            const isExpense = rec.type === 'expense';

            return (
              <div
                key={rec.id}
                className={`p-5 rounded-2xl border transition-all hover:shadow-md ${
                  isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-base ${
                      isExpense ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-500'
                    }`}>
                      <Repeat className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-base">{rec.title}</h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-slate-400">
                          {rec.frequency === 'monthly'
                            ? `ماهانه (روز ${toPersianDigits(rec.dayOfMonth || 1)} ماه)`
                            : rec.frequency === 'weekly'
                            ? 'هفتگی'
                            : 'روزانه'}
                        </span>
                        {rec.bankName && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300">
                            {rec.bankName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                    isExpense
                      ? 'bg-red-500/10 text-red-500 border border-red-500/20'
                      : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                  }`}>
                    {isExpense ? 'هزینه تکراری' : 'درآمد تکراری'}
                  </span>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400 block">مبلغ در هر دوره:</span>
                    <span className={`font-black text-base ${isExpense ? 'text-red-500' : 'text-emerald-500'}`}>
                      {formatToman(rec.amount)}
                    </span>
                  </div>

                  <button
                    onClick={() => handleDelete(rec.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                    title="حذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-md p-6 rounded-3xl border shadow-2xl ${
            isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">تعریف تراکنش دوره‌ای</h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveRecurring} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">نوع تراکنش</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormType('expense')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                      formType === 'expense'
                        ? 'bg-red-600 text-white shadow-md'
                        : isDark
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    هزینه تکراری (اجاره، قبوض...)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormType('income')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                      formType === 'income'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : isDark
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    درآمد تکراری (حقوق، سود...)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">عنوان</label>
                <input
                  type="text"
                  required
                  placeholder="مثلاً اجاره آپارتمان، اشتراک اینترنت..."
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">مبلغ به تومان</label>
                <input
                  type="number"
                  required
                  placeholder="مثلاً 12000000"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">تواتر دوره</label>
                  <select
                    value={formFrequency}
                    onChange={(e) => setFormFrequency(e.target.value as any)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="monthly">ماهانه</option>
                    <option value="weekly">هفتگی</option>
                    <option value="daily">روزانه</option>
                  </select>
                </div>

                {formFrequency === 'monthly' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-400 mb-1.5">روز در ماه (۱ تا ۳۱)</label>
                    <input
                      type="number"
                      min="1"
                      max="31"
                      value={formDayOfMonth}
                      onChange={(e) => setFormDayOfMonth(e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                      }`}
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">حساب بانکی مرتبط</label>
                <select
                  value={formBankId}
                  onChange={(e) => setFormBankId(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
                >
                  ذخیره و فعال‌سازی
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
