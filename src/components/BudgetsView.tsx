import React, { useState } from 'react';
import {
  PieChart as PieIcon,
  Plus,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Folder,
  Tag,
  Calendar,
  Trash2,
  Edit2,
  X,
  Target,
  Layers,
  ArrowUpRight
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Budget, Category, BudgetStatus } from '../types';
import { storageService } from '../services/storage';
import { formatToman, toPersianDigits, getPersianDate } from '../utils/persian';
import { EmptyState } from './EmptyState';

interface BudgetsViewProps {
  budgets: Budget[];
  categories: Category[];
  budgetStatuses: BudgetStatus[];
  onBudgetUpdated?: () => void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  budgets,
  categories,
  budgetStatuses,
  onBudgetUpdated,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formPeriod, setFormPeriod] = useState<'monthly' | 'project'>('monthly');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formProject, setFormProject] = useState('');
  const [formThreshold, setFormThreshold] = useState('80');

  const totalBudgeted = budgets.reduce((sum, b) => sum + b.amount, 0);
  const totalSpentInBudgets = budgetStatuses.reduce((sum, bs) => sum + bs.spentAmount, 0);
  const overallPercentage = totalBudgeted > 0 ? Math.round((totalSpentInBudgets / totalBudgeted) * 100) : 0;

  const handleOpenCreate = () => {
    setFormTitle('');
    setFormAmount('');
    setFormPeriod('monthly');
    setFormCategoryId(categories[0]?.id || '');
    setFormProject('');
    setFormThreshold('80');
    setIsCreateModalOpen(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseInt(formAmount.replace(/,/g, ''), 10);
    const numThreshold = parseInt(formThreshold, 10) || 80;
    if (!formTitle.trim() || isNaN(numAmount) || numAmount <= 0) return;

    const cat = categories.find((c) => c.id === formCategoryId);

    await storageService.saveBudget({
      title: formTitle.trim(),
      amount: numAmount,
      period: formPeriod,
      month: formPeriod === 'monthly' ? 'current' : undefined,
      categoryId: formCategoryId || undefined,
      categoryName: cat ? cat.name : undefined,
      project: formPeriod === 'project' ? formProject.trim() : undefined,
      alertThreshold: numThreshold,
    });

    setIsCreateModalOpen(false);
    onBudgetUpdated?.();
  };

  const handleDeleteBudget = async (id: string) => {
    if (window.confirm('آیا از حذف این بودجه اطمینان دارید؟')) {
      await storageService.deleteBudget(id);
      onBudgetUpdated?.();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">بودجه‌بندی و پایش مصارف</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            تعیین سقف هزینه بر اساس دسته‌بندی و پروژه، با هشدار خودکار در صورت عبور از ۸۰٪ و ۱۰۰٪ بودجه
          </p>
        </div>
        <button
          id="btn-add-budget"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          <span>تعریف بودجه جدید</span>
        </button>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className={`p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-200/80 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">مجموع سقف بودجه‌ها</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {formatToman(totalBudgeted)}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            مجموع سقف‌های مالی تعریف‌شده برای ماه و پروژه‌ها
          </p>
        </div>

        <div className={`p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-200/80 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">کل مصرف واقعی</span>
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-blue-500">
              {formatToman(totalSpentInBudgets)}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            مجموع هزینه‌های ثبت‌شده تا این لحظه در بودجه‌های فعال
          </p>
        </div>

        <div className={`p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-200/80 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">میانگین پیشرفت مصرف</span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <PieIcon className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className={`text-2xl font-black tracking-tight ${
              overallPercentage >= 100 ? 'text-red-500' : overallPercentage >= 80 ? 'text-amber-500' : 'text-emerald-500'
            }`}>
              {toPersianDigits(overallPercentage)}٪
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            {overallPercentage >= 100
              ? 'تخطی از سقف برخی بودجه‌ها رخ داده است'
              : overallPercentage >= 80
              ? 'نزدیک به سقف بودجه تعیین شده'
              : 'مصرف در وضعیت ایمن و کنترل شده است'}
          </p>
        </div>
      </div>

      {/* Budget Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {budgetStatuses.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              icon={Target}
              title="هیچ بودجه‌ای تعریف نشده است"
              description="با تعیین سقف بودجه برای دسته‌بندی‌ها، پروژه‌ها یا تگ‌ها، از هزینه‌کردهای اضافی پیشگیری کنید."
              primaryActionLabel="تعریف بودجه جدید"
              onPrimaryAction={() => setIsCreateModalOpen(true)}
            />
          </div>
        ) : (
          budgetStatuses.map((bs) => {
            const { budget, spentAmount, remainingAmount, percentage, status } = bs;
            const isDanger = status === 'danger';
            const isWarning = status === 'warning';

            return (
              <div
                key={budget.id}
                className={`p-5 rounded-2xl border transition-all hover:shadow-md ${
                  isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-base ${
                      isDanger
                        ? 'bg-red-500/10 text-red-500'
                        : isWarning
                        ? 'bg-amber-500/10 text-amber-500'
                        : 'bg-emerald-500/10 text-emerald-500'
                    }`}>
                      {isDanger ? (
                        <AlertCircle className="w-5 h-5" />
                      ) : isWarning ? (
                        <AlertTriangle className="w-5 h-5" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-base">{budget.title}</h4>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-slate-400">
                          {budget.period === 'monthly' ? 'ماهانه' : `پروژه ${budget.project}`}
                        </span>
                        {budget.categoryName && (
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300">
                            {budget.categoryName}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                    isDanger
                      ? 'bg-red-500/10 text-red-500 border border-red-500/20'
                      : isWarning
                      ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                      : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                  }`}>
                    {isDanger ? 'تخطی از سقف' : isWarning ? 'هشدار مصرف' : 'وضعیت عادی'}
                  </span>
                </div>

                {/* Progress Bar & Amount Numbers */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 dark:text-slate-400">
                      مصرف: {formatToman(spentAmount)} از {formatToman(budget.amount)}
                    </span>
                    <span className={`font-black text-sm ${
                      isDanger ? 'text-red-500' : isWarning ? 'text-amber-500' : 'text-emerald-500'
                    }`}>
                      {toPersianDigits(percentage)}٪
                    </span>
                  </div>

                  <div className="w-full bg-slate-100 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all rounded-full ${
                        isDanger ? 'bg-red-500' : isWarning ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, percentage)}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2">
                    <span>
                      {remainingAmount >= 0
                        ? `باقی‌مانده مجاز: ${formatToman(remainingAmount)}`
                        : `مازاد هزینه: ${formatToman(Math.abs(remainingAmount))}`}
                    </span>
                    <span>آستانه هشدار: {toPersianDigits(budget.alertThreshold || 80)}٪</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700/60">
                  <button
                    onClick={() => handleDeleteBudget(budget.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                    title="حذف بودجه"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Budget Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-md p-6 rounded-3xl border shadow-2xl ${
            isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">تعریف سقف بودجه جدید</h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBudget} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">عنوان بودجه</label>
                <input
                  type="text"
                  required
                  placeholder="مثلاً بودجه رستوران و کافه، بودجه پروژه خزرشهر..."
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">نوع و دوره بودجه</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormPeriod('monthly')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                      formPeriod === 'monthly'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : isDark
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    ماهانه
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormPeriod('project')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                      formPeriod === 'project'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : isDark
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    مخصوص پروژه
                  </button>
                </div>
              </div>

              {formPeriod === 'monthly' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">دسته‌بندی (اختیاری)</label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="">همه دسته‌بندی‌ها (کل ماه)</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">نام پروژه</label>
                  <input
                    type="text"
                    required
                    placeholder="مثلاً خزرشهر، نیاوران، بابلسر..."
                    value={formProject}
                    onChange={(e) => setFormProject(e.target.value)}
                    className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">سقف بودجه به تومان</label>
                <input
                  type="number"
                  required
                  placeholder="مثلاً 10000000"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">درصد آستانه هشدار</label>
                <input
                  type="number"
                  min="50"
                  max="95"
                  value={formThreshold}
                  onChange={(e) => setFormThreshold(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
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
                  ذخیره بودجه
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
