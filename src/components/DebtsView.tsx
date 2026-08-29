import React, { useState } from 'react';
import {
  HandCoins,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertTriangle,
  User,
  Calendar,
  CreditCard,
  Trash2,
  Edit2,
  DollarSign,
  Check,
  X,
  AlertCircle
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Debt, Bank, Transaction } from '../types';
import { storageService } from '../services/storage';
import { formatToman, toPersianDigits, getPersianDate, getRelativePersianTime } from '../utils/persian';
import { EmptyState } from './EmptyState';

interface DebtsViewProps {
  debts: Debt[];
  banks: Bank[];
  onDebtUpdated?: () => void;
}

export const DebtsView: React.FC<DebtsViewProps> = ({ debts, banks, onDebtUpdated }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [activeFilter, setActiveFilter] = useState<'all' | 'payable' | 'receivable'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'partial' | 'paid'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null);

  // Form states for creating debt
  const [formPersonName, setFormPersonName] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formType, setFormType] = useState<'payable' | 'receivable'>('payable');
  const [formDescription, setFormDescription] = useState('');
  const [formDueDate, setFormDueDate] = useState('');

  // Form states for paying debt
  const [payAmount, setPayAmount] = useState('');
  const [payBankId, setPayBankId] = useState(banks[0]?.id || '');
  const [payDescription, setPayDescription] = useState('');

  // Calculations
  const filteredDebts = debts.filter((d) => {
    if (activeFilter !== 'all' && d.type !== activeFilter) return false;
    if (statusFilter !== 'all' && d.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const inPerson = d.personName.toLowerCase().includes(q);
      const inDesc = (d.description || '').toLowerCase().includes(q);
      if (!inPerson && !inDesc) return false;
    }
    return true;
  });

  const totalPayable = debts
    .filter((d) => d.type === 'payable' && d.status !== 'paid')
    .reduce((sum, d) => sum + (d.remainingAmount ?? d.amount ?? 0), 0);

  const totalReceivable = debts
    .filter((d) => d.type === 'receivable' && d.status !== 'paid')
    .reduce((sum, d) => sum + (d.remainingAmount ?? d.amount ?? 0), 0);

  const handleOpenCreate = () => {
    setFormPersonName('');
    setFormAmount('');
    setFormType('payable');
    setFormDescription('');
    setFormDueDate('');
    setIsCreateModalOpen(true);
  };

  const handleSaveDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseInt(formAmount.replace(/,/g, ''), 10);
    if (!formPersonName.trim() || isNaN(numAmount) || numAmount <= 0) return;

    await storageService.saveDebt({
      personName: formPersonName.trim(),
      amount: numAmount,
      remainingAmount: numAmount,
      paidAmount: 0,
      type: formType,
      description: formDescription.trim(),
      date: new Date().toISOString(),
      dueDate: formDueDate ? new Date(formDueDate).toISOString() : undefined,
      status: 'open',
    });

    setIsCreateModalOpen(false);
    onDebtUpdated?.();
  };

  const handleOpenPay = (debt: Debt) => {
    setSelectedDebt(debt);
    setPayAmount(debt.remainingAmount.toString());
    setPayBankId(banks[0]?.id || '');
    setPayDescription(debt.type === 'payable' ? `تسویه بدهی به ${debt.personName}` : `دریافت طلب از ${debt.personName}`);
    setIsPayModalOpen(true);
  };

  const handleExecutePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDebt) return;
    const numPay = parseInt(payAmount.replace(/,/g, ''), 10);
    if (isNaN(numPay) || numPay <= 0) return;

    await storageService.payDebt(selectedDebt.id, numPay, payBankId, payDescription);
    setIsPayModalOpen(false);
    setSelectedDebt(null);
    onDebtUpdated?.();
  };

  const handleDeleteDebt = async (id: string) => {
    if (window.confirm('آیا از حذف این رکورد اطمینان دارید؟')) {
      await storageService.deleteDebt(id);
      onDebtUpdated?.();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Stats Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">مدیریت بدهی‌ها و مطالبات</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            ثبت، پیگیری و تسویه هوشمند بدهی‌ها و طلب‌ها به همراه اتصال خودکار به حساب‌های بانکی
          </p>
        </div>
        <button
          id="btn-add-debt"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" />
          <span>ثبت بدهی یا طلب جدید</span>
        </button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className={`p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-200/80 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">بدهی‌های باز (باید پرداخت شود)</span>
            <div className="w-9 h-9 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-red-500">
              {formatToman(totalPayable)}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            مجموع مبالغی که باید به اشخاص و طرف‌های حساب پرداخت کنید
          </p>
        </div>

        <div className={`p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-200/80 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">مطالبات باز (طلب از دیگران)</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black tracking-tight text-emerald-500">
              {formatToman(totalReceivable)}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            مبالغی که طلبکار هستید و پس از دریافت به موجودی بانک افزوده می‌شود
          </p>
        </div>

        <div className={`p-5 rounded-2xl border transition-all ${
          isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-white border-slate-200/80 shadow-sm'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">تراز خالص بدهی و طلب</span>
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <HandCoins className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className={`text-2xl font-black tracking-tight ${
              totalReceivable - totalPayable >= 0 ? 'text-emerald-500' : 'text-amber-500'
            }`}>
              {formatToman(Math.abs(totalReceivable - totalPayable))}
              <span className="text-xs font-normal mr-1">
                {totalReceivable - totalPayable >= 0 ? '(تراز مثبت / بستانکار)' : '(تراز منفی / بدهکار)'}
              </span>
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-2">
            تفاوت کل طلب‌ها منهای بدهی‌های معوق
          </p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className={`p-4 rounded-2xl border flex flex-col md:flex-row items-center justify-between gap-4 ${
        isDark ? 'bg-slate-800/40 border-slate-700' : 'bg-white border-slate-200'
      }`}>
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <button
            onClick={() => setActiveFilter('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
              activeFilter === 'all'
                ? 'bg-emerald-600 text-white'
                : isDark
                ? 'bg-slate-700/60 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            همه موارد ({toPersianDigits(debts.length)})
          </button>
          <button
            onClick={() => setActiveFilter('payable')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
              activeFilter === 'payable'
                ? 'bg-red-600 text-white'
                : isDark
                ? 'bg-slate-700/60 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            بدهی‌های من ({toPersianDigits(debts.filter(d => d.type === 'payable').length)})
          </button>
          <button
            onClick={() => setActiveFilter('receivable')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
              activeFilter === 'receivable'
                ? 'bg-emerald-600 text-white'
                : isDark
                ? 'bg-slate-700/60 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            مطالبات و طلب‌ها ({toPersianDigits(debts.filter(d => d.type === 'receivable').length)})
          </button>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="جستجوی نام یا شرح..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pr-9 pl-3 py-1.5 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className={`px-3 py-1.5 rounded-xl text-xs border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
              isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
            }`}
          >
            <option value="all">تمام وضعیت‌ها</option>
            <option value="open">تسویه نشده (باز)</option>
            <option value="partial">تسویه جزئی</option>
            <option value="paid">کاملاً تسویه شده</option>
          </select>
        </div>
      </div>

      {/* Debts List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredDebts.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              icon={HandCoins}
              title="هیچ بدهی یا طلبی یافت نشد"
              description="می‌توانید بدهی‌ها و طلب‌های خود را با جزئیات سررسید و نام طرف حساب ثبت و پیگیری کنید."
              primaryActionLabel="ثبت بدهی یا طلب جدید"
              onPrimaryAction={() => setIsCreateModalOpen(true)}
            />
          </div>
        ) : (
          filteredDebts.map((debt) => {
            const isPayable = debt.type === 'payable';
            const progress = debt.amount > 0 ? Math.round(((debt.paidAmount || 0) / debt.amount) * 100) : 0;
            const isSettled = debt.status === 'paid' || debt.remainingAmount <= 0;

            return (
              <div
                key={debt.id}
                className={`p-5 rounded-2xl border transition-all hover:shadow-md ${
                  isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-white border-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-base ${
                      isPayable
                        ? 'bg-red-500/10 text-red-500'
                        : 'bg-emerald-500/10 text-emerald-500'
                    }`}>
                      {debt.personName.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-base">{debt.personName}</h4>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                          isPayable
                            ? 'bg-red-500/10 text-red-500 border border-red-500/20'
                            : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'
                        }`}>
                          {isPayable ? 'بدهی من' : 'طلب من'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{debt.description || 'بدون شرح'}</p>
                    </div>
                  </div>

                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                    isSettled
                      ? 'bg-emerald-500/10 text-emerald-500'
                      : debt.status === 'partial'
                      ? 'bg-amber-500/10 text-amber-500'
                      : 'bg-slate-500/10 text-slate-400'
                  }`}>
                    {isSettled ? 'تسویه شده' : debt.status === 'partial' ? 'تسویه بخشی' : 'تسویه نشده'}
                  </span>
                </div>

                {/* Amount Progress & Metrics */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 dark:text-slate-400">مانده تسویه:</span>
                    <span className={`font-black text-sm ${isPayable ? 'text-red-500' : 'text-emerald-500'}`}>
                      {formatToman(debt.remainingAmount)}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all rounded-full ${isPayable ? 'bg-red-500' : 'bg-emerald-500'}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5">
                    <span>کل مبلغ: {formatToman(debt.amount)}</span>
                    <span>پرداخت شده: {formatToman(debt.paidAmount || 0)} ({toPersianDigits(progress)}٪)</span>
                  </div>
                </div>

                {/* Due Date & Action Buttons */}
                <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-700/60">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {debt.dueDate
                        ? `موعد: ${getPersianDate(debt.dueDate)}`
                        : `ثبت: ${getRelativePersianTime(debt.date)}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDeleteDebt(debt.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                      title="حذف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                    {!isSettled && (
                      <button
                        onClick={() => handleOpenPay(debt)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm transition-all ${
                          isPayable
                            ? 'bg-red-600 hover:bg-red-700 text-white'
                            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        }`}
                      >
                        <DollarSign className="w-3.5 h-3.5" />
                        <span>{isPayable ? 'پرداخت بدهی' : 'دریافت طلب'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Debt Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-md p-6 rounded-3xl border shadow-2xl ${
            isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">ثبت بدهی یا طلب جدید</h3>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDebt} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">نوع تعهد مالی</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormType('payable')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                      formType === 'payable'
                        ? 'bg-red-600 text-white shadow-md'
                        : isDark
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    بدهکارم (باید پرداخت کنم)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormType('receivable')}
                    className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
                      formType === 'receivable'
                        ? 'bg-emerald-600 text-white shadow-md'
                        : isDark
                        ? 'bg-slate-800 text-slate-300'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    طلبکارم (باید دریافت کنم)
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">نام شخص یا طرف حساب</label>
                <input
                  type="text"
                  required
                  placeholder="مثلاً علی رضایی، مهندس حسینی..."
                  value={formPersonName}
                  onChange={(e) => setFormPersonName(e.target.value)}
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
                  placeholder="مثلاً 5000000"
                  value={formAmount}
                  onChange={(e) => setFormAmount(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">شرح و علت قرض</label>
                <input
                  type="text"
                  placeholder="مثلاً بابت خرید میلگرد، قرض دوستانه..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">موعد سررسید (اختیاری)</label>
                <input
                  type="date"
                  value={formDueDate}
                  onChange={(e) => setFormDueDate(e.target.value)}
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
                  ذخیره و ثبت
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Debt Modal */}
      {isPayModalOpen && selectedDebt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className={`w-full max-w-md p-6 rounded-3xl border shadow-2xl ${
            isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-lg">
                {selectedDebt.type === 'payable' ? `تسویه بدهی به ${selectedDebt.personName}` : `دریافت طلب از ${selectedDebt.personName}`}
              </h3>
              <button
                onClick={() => setIsPayModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mb-4 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">کل تعهد:</span>
                <span className="font-bold">{formatToman(selectedDebt.amount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">مانده بدهی:</span>
                <span className="font-bold text-emerald-500">{formatToman(selectedDebt.remainingAmount)}</span>
              </div>
            </div>

            <form onSubmit={handleExecutePayment} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">مبلغ پرداختی (تومان)</label>
                <input
                  type="number"
                  required
                  max={selectedDebt.remainingAmount}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  {selectedDebt.type === 'payable' ? 'برداشت از حساب بانکی' : 'واریز به حساب بانکی'}
                </label>
                <select
                  value={payBankId}
                  onChange={(e) => setPayBankId(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                >
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} (موجودی: {formatToman(b.balance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">شرح تراکنش</label>
                <input
                  type="text"
                  value={payDescription}
                  onChange={(e) => setPayDescription(e.target.value)}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-900'
                  }`}
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsPayModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
                >
                  ثبت و به‌روزرسانی موجودی بانک
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
