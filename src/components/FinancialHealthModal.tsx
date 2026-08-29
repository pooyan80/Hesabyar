import React from 'react';
import {
  X,
  Activity,
  CheckCircle2,
  AlertTriangle,
  TrendingUp,
  ShieldCheck,
  PiggyBank,
  Scale,
  Sparkles,
  ArrowUpRight,
  Info
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { FinancialStats } from '../types';
import { formatToman, toPersianDigits } from '../utils/persian';

interface FinancialHealthModalProps {
  isOpen: boolean;
  onClose: () => void;
  stats: FinancialStats;
}

export const FinancialHealthModal: React.FC<FinancialHealthModalProps> = ({
  isOpen,
  onClose,
  stats,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  if (!isOpen) return null;

  const score = stats.healthScore?.score || stats.financialHealthScore || 75;
  const grade = stats.healthScore?.grade || 'خوب';
  const savingsRate = stats.healthScore?.savingsRate || 0;
  const debtRatio = stats.healthScore?.debtToAssetRatio || 0;
  const emergencyMonths = stats.healthScore?.emergencyFundMonths || 0;

  // Factor 1: Cash Flow Status (max 20 pts)
  const isPositiveCashFlow = stats.netCashFlow > 0;
  // Factor 2: Savings Rate (max 10 pts)
  const isGoodSavings = savingsRate >= 20;
  // Factor 3: Debt to Asset Ratio (max 10 pts)
  const isSafeDebtRatio = debtRatio <= 30;
  // Factor 4: Emergency Fund (max 10 pts)
  const isAdequateEmergency = emergencyMonths >= 3;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className={`w-full max-w-2xl ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        } border rounded-3xl p-6 sm:p-7 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto transition-colors`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between border-b ${isDark ? 'border-slate-800' : 'border-slate-200'} pb-4`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h3 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-slate-900'}`}>
                شفافیت امتیاز سلامت مالی (Health Score)
              </h3>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                بررسی دقیق عوامل سازنده امتیاز و وضعیت انضباط مالی
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-800/40 text-slate-400 hover:text-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Score Hero Badge */}
        <div
          className={`p-6 rounded-3xl border flex flex-col sm:flex-row items-center justify-between gap-6 ${
            isDark
              ? 'bg-gradient-to-br from-indigo-950/40 via-slate-900 to-slate-900 border-indigo-900/40'
              : 'bg-gradient-to-br from-indigo-50/80 via-white to-slate-50 border-indigo-100'
          }`}
        >
          <div className="space-y-1 text-center sm:text-right">
            <div className="flex items-center justify-center sm:justify-start gap-2">
              <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                score >= 80
                  ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                  : score >= 65
                  ? 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/20'
                  : score >= 45
                  ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                  : 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
              }`}>
                سطح سلامت: {grade}
              </span>
            </div>
            <h4 className={`text-xl font-black ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {score >= 80
                ? 'وضعیت مالی شما در شرایط بسیار مطلوبی قرار دارد.'
                : score >= 65
                ? 'ساختار مالی شما باثبات است و با چند بهینه‌سازی عالی خواهد شد.'
                : 'برخی بخش‌ها نیازمند توجه و مدیریت هزینه‌ها هستند.'}
            </h4>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'} max-w-md`}>
              این شاخص به صورت قطعی و ریاضی بر اساس جریان نقدی، سطح بدهی، پس‌انداز ماهانه و پشتوانه موجودی محاسبه می‌شود.
            </p>
          </div>

          <div className="flex flex-col items-center justify-center shrink-0">
            <div className="w-24 h-24 rounded-full border-4 border-indigo-500/30 flex items-center justify-center bg-indigo-500/5 shadow-inner">
              <span className="text-3xl font-black text-indigo-500 font-mono">
                {toPersianDigits(score)}
              </span>
            </div>
            <span className="text-[11px] text-slate-400 mt-1 font-medium">از ۱۰۰ امتیاز</span>
          </div>
        </div>

        {/* 4 Pillars Breakdown */}
        <div className="space-y-3">
          <h5 className={`font-bold text-sm ${isDark ? 'text-slate-200' : 'text-slate-800'} flex items-center gap-2`}>
            <span>📊</span>
            <span>۴ ستون اصلی ارزیابی سلامت مالی</span>
          </h5>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Pillar 1: Net Cash Flow */}
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                isPositiveCashFlow
                  ? isDark ? 'bg-emerald-950/20 border-emerald-900/40' : 'bg-emerald-50/50 border-emerald-200/80'
                  : isDark ? 'bg-rose-950/20 border-rose-900/40' : 'bg-rose-50/50 border-rose-200/80'
              }`}
            >
              <div className={`p-2.5 rounded-xl shrink-0 ${isPositiveCashFlow ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                <TrendingUp className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs">جریان نقدی ماهانه</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isPositiveCashFlow ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/20 text-rose-600 dark:text-rose-400'}`}>
                    {isPositiveCashFlow ? '+۲۰ امتیاز' : '۰ امتیاز'}
                  </span>
                </div>
                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-1`}>
                  {isPositiveCashFlow
                    ? `مازاد درآمد ${formatToman(stats.netCashFlow)} در ماه جاری ثبت شده است.`
                    : `مخارج ماه بیشتر از درآمدهای ثبت شده است (کسری ${formatToman(Math.abs(stats.netCashFlow))}).`}
                </p>
              </div>
            </div>

            {/* Pillar 2: Savings Rate */}
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                isGoodSavings
                  ? isDark ? 'bg-emerald-950/20 border-emerald-900/40' : 'bg-emerald-50/50 border-emerald-200/80'
                  : isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className={`p-2.5 rounded-xl shrink-0 ${isGoodSavings ? 'bg-emerald-500/10 text-emerald-500' : 'bg-indigo-500/10 text-indigo-500'}`}>
                <PiggyBank className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs">نرخ پس‌انداز</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isGoodSavings ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-slate-500/20 text-slate-500'}`}>
                    {isGoodSavings ? '+۱۰ امتیاز' : '۰ امتیاز'}
                  </span>
                </div>
                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-1`}>
                  {toPersianDigits(savingsRate)}٪ از درآمد ماه ذخیره شده است (هدف استاندارد حداقل ۲۰٪).
                </p>
              </div>
            </div>

            {/* Pillar 3: Debt-to-Asset Ratio */}
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                isSafeDebtRatio
                  ? isDark ? 'bg-emerald-950/20 border-emerald-900/40' : 'bg-emerald-50/50 border-emerald-200/80'
                  : isDark ? 'bg-amber-950/20 border-amber-900/40' : 'bg-amber-50/50 border-amber-200/80'
              }`}
            >
              <div className={`p-2.5 rounded-xl shrink-0 ${isSafeDebtRatio ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                <Scale className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs">نسبت بدهی به دارایی</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isSafeDebtRatio ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'}`}>
                    {isSafeDebtRatio ? '+۱۰ امتیاز' : '۰ امتیاز'}
                  </span>
                </div>
                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-1`}>
                  بدهی‌ها معادل {toPersianDigits(debtRatio)}٪ از کل موجودی نقد است (محدوده امن: زیر ۳۰٪).
                </p>
              </div>
            </div>

            {/* Pillar 4: Emergency Fund Months */}
            <div
              className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
                isAdequateEmergency
                  ? isDark ? 'bg-emerald-950/20 border-emerald-900/40' : 'bg-emerald-50/50 border-emerald-200/80'
                  : isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <div className={`p-2.5 rounded-xl shrink-0 ${isAdequateEmergency ? 'bg-emerald-500/10 text-emerald-500' : 'bg-blue-500/10 text-blue-500'}`}>
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs">پشتوانه صندوق اضطراری</span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isAdequateEmergency ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-slate-500/20 text-slate-500'}`}>
                    {isAdequateEmergency ? '+۱۰ امتیاز' : '۰ امتیاز'}
                  </span>
                </div>
                <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-600'} mt-1`}>
                  موجودی نقد پاسخگوی {toPersianDigits(emergencyMonths)} ماه هزینه‌های جاری شماست (هدف: حداقل ۳ ماه).
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Actionable Recommendations */}
        <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'} space-y-2.5`}>
          <h5 className={`font-bold text-xs ${isDark ? 'text-indigo-400' : 'text-indigo-600'} flex items-center gap-1.5`}>
            <Sparkles className="w-4 h-4" />
            <span>پیشنهادهای کلیدی برای ارتقای امتیاز سلامت مالی</span>
          </h5>
          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            {stats.totalDebtsPayable > 0 && (
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold">•</span>
                <span>تسویه زودهنگام بدهی‌های جاری جهت کاهش ریسک و افزایش نسبت دارایی خالص.</span>
              </li>
            )}
            {savingsRate < 20 && (
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold">•</span>
                <span>تعریف بودجه‌بندی ماهانه برای دسته‌های پرتکرار (خوراک، خرید) جهت رساندن پس‌انداز به ۲۰٪.</span>
              </li>
            )}
            <li className="flex items-start gap-2">
              <span className="text-emerald-500 font-bold">•</span>
              <span>ثبت روزانه هزینه‌ها بلافاصله پس از پرداخت به وسیله دستیار صوتی حسابیار.</span>
            </li>
          </ul>
        </div>

        {/* Footer */}
        <div className="flex justify-end pt-2">
          <button
            onClick={onClose}
            className="py-2.5 px-6 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors"
          >
            متوجه شدم
          </button>
        </div>
      </div>
    </div>
  );
};
