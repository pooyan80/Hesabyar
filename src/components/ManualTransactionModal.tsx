import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  DollarSign,
  Building2,
  Folder,
  Tag as TagIcon,
  FileText,
  Calendar,
  AlertCircle,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Transaction, Bank, Category, TransactionType, DuplicateCheckResult } from '../types';
import { formatToman, toPersianDigits } from '../utils/persian';
import { storage } from '../services/storage';

interface ManualTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (tx: Omit<Transaction, 'id' | 'createdAt'> & { id?: string }) => void;
  editingTransaction?: Transaction | null;
  banks: Bank[];
  categories: Category[];
  initialType?: TransactionType;
  initialBankId?: string;
}

export const ManualTransactionModal: React.FC<ManualTransactionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingTransaction,
  banks,
  categories,
  initialType = 'expense',
  initialBankId,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState<number | ''>('');
  const [bankId, setBankId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [personName, setPersonName] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [tagsInput, setTagsInput] = useState<string>('');
  const [date, setDate] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Duplicate Check state
  const [duplicateWarning, setDuplicateWarning] = useState<DuplicateCheckResult | null>(null);

  useEffect(() => {
    if (editingTransaction) {
      setType(editingTransaction.type || 'expense');
      setAmount(editingTransaction.amount);
      setBankId(editingTransaction.bankId);
      setCategoryId(editingTransaction.categoryId);
      setPersonName(editingTransaction.personName || '');
      setDescription(editingTransaction.description);
      setTagsInput(editingTransaction.tags?.join('، ') || '');
      setDate(editingTransaction.date?.split('T')[0] || new Date().toISOString().split('T')[0]);
    } else {
      setType(initialType || 'expense');
      setAmount('');
      setBankId(initialBankId || banks[0]?.id || '');
      setCategoryId(categories[0]?.id || '');
      setPersonName('');
      setDescription('');
      setTagsInput('');
      setDate(new Date().toISOString().split('T')[0]);
    }
    setErrorMsg(null);
    setDuplicateWarning(null);
  }, [editingTransaction, isOpen, banks, categories, initialType, initialBankId]);

  if (!isOpen) return null;

  const prepareTransactionData = (): (Omit<Transaction, 'id' | 'createdAt'> & { id?: string }) | null => {
    if (!amount || Number(amount) <= 0) {
      setErrorMsg('لطفاً مبلغ معتبری وارد کنید.');
      return null;
    }
    if (!description.trim()) {
      setErrorMsg('لطفاً شرح تراکنش را بنویسید.');
      return null;
    }

    const selectedBank = banks.find((b) => b.id === bankId) || banks[0];
    const selectedCat = categories.find((c) => c.id === categoryId) || categories[0];

    const tags = tagsInput
      .split(/[,،]+/)
      .map((t) => t.trim().replace(/^#/, ''))
      .filter((t) => t.length > 0);

    return {
      id: editingTransaction?.id,
      userId: 'usr_default',
      amount: Number(amount),
      currency: 'تومان',
      type,
      bankId: selectedBank?.id || 'bank-saman',
      bankName: selectedBank?.name || 'بانک سامان',
      categoryId: selectedCat?.id || 'cat-other',
      categoryName: selectedCat?.name || 'سایر',
      personName: personName.trim() || undefined,
      description: description.trim(),
      tags,
      date: new Date(date || Date.now()).toISOString(),
      source: editingTransaction?.source || 'manual',
      voiceTranscript: editingTransaction?.voiceTranscript,
    };
  };

  const handleSubmit = (e: React.FormEvent, forceSave = false) => {
    e.preventDefault();
    setErrorMsg(null);

    const txData = prepareTransactionData();
    if (!txData) return;

    // Check duplicate if not forced and not editing existing
    if (!forceSave && !editingTransaction) {
      const dupResult = storage.checkDuplicate({
        amount: txData.amount,
        bankId: txData.bankId,
        bankName: txData.bankName,
        type: txData.type,
        description: txData.description,
        date: txData.date,
      });

      if (dupResult.isDuplicate) {
        setDuplicateWarning(dupResult);
        return;
      }
    }

    onSave(txData);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
      <div
        className={`w-full max-w-lg ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        } border rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto transition-colors`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between border-b ${isDark ? 'border-slate-800' : 'border-slate-200'} pb-4`}>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-500">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {editingTransaction ? 'ویرایش تراکنش مالی' : 'ثبت تراکنش دستی'}
              </h3>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {editingTransaction ? 'تغییر امن مشخصات و بازنگری خودکار مانده بانک' : 'ورود مستقیم و بررسی بلادرنگ تکرار'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-2 rounded-xl ${
              isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
            } transition-colors`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Duplicate Warning Dialog */}
        {duplicateWarning && (
          <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 space-y-3 animate-in fade-in">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-sm">هشدار احتمال تراکنش تکراری ({toPersianDigits(duplicateWarning.confidence)}٪ تطابق)</p>
                <p className="text-xs leading-relaxed">{duplicateWarning.reason}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-1 border-t border-amber-500/20">
              <button
                type="button"
                onClick={() => setDuplicateWarning(null)}
                className="px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-500/10 hover:bg-amber-500/20 transition-colors"
              >
                بازنگری و ویرایش
              </button>
              <button
                type="button"
                onClick={(e) => handleSubmit(e, true)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm transition-colors"
              >
                تایید و ثبت با وجود تشابه
              </button>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={(e) => handleSubmit(e, false)} className="space-y-4">
          {/* Type Selector */}
          <div>
            <label className={`block text-xs font-semibold mb-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              نوع تراکنش
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'expense', label: 'هزینه', color: 'text-rose-500 border-rose-500/30 bg-rose-500/10' },
                { id: 'income', label: 'درآمد', color: 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10' },
                { id: 'debt_payment', label: 'پرداخت بدهی', color: 'text-amber-500 border-amber-500/30 bg-amber-500/10' },
                { id: 'debt_receivable', label: 'وصول طلب', color: 'text-cyan-500 border-cyan-500/30 bg-cyan-500/10' },
              ].map((item) => (
                <button
                  type="button"
                  key={item.id}
                  onClick={() => setType(item.id as TransactionType)}
                  className={`py-2 px-2 rounded-xl text-xs font-medium border text-center transition-all ${
                    type === item.id
                      ? `${item.color} font-bold shadow-sm ring-1 ring-offset-0 ring-current`
                      : isDark
                      ? 'bg-slate-800/40 border-slate-700/50 text-slate-400 hover:bg-slate-800'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              مبلغ (تومان) *
            </label>
            <div className="relative">
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="مثلاً: ۵۰۰,۰۰۰"
                required
                className={`w-full py-2.5 px-4 rounded-2xl border text-sm font-semibold pl-14 transition-colors ${
                  isDark
                    ? 'bg-slate-800/60 border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-500'
                } focus:outline-none`}
              />
              <span className={`absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                تومان
              </span>
            </div>
            {amount !== '' && Number(amount) > 0 && (
              <p className="text-[11px] text-indigo-500 font-medium mt-1">
                معادل: {formatToman(Number(amount))}
              </p>
            )}
          </div>

          {/* Bank & Category */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                حساب بانکی *
              </label>
              <select
                value={bankId}
                onChange={(e) => setBankId(e.target.value)}
                className={`w-full py-2.5 px-3 rounded-2xl border text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-slate-800/60 border-slate-700 text-white focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-500'
                } focus:outline-none`}
              >
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (مانده: {toPersianDigits(Math.round(b.balance / 1000).toLocaleString())} ه.ت)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                دسته‌بندی *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={`w-full py-2.5 px-3 rounded-2xl border text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-slate-800/60 border-slate-700 text-white focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-500'
                } focus:outline-none`}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Person Name for Debts */}
          {(type === 'debt_payment' || type === 'debt_receivable') && (
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                نام طرف حساب (شخص) *
              </label>
              <input
                type="text"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="مثلاً: علی رضایی"
                className={`w-full py-2.5 px-4 rounded-2xl border text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-slate-800/60 border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-500'
                } focus:outline-none`}
              />
            </div>
          )}

          {/* Description */}
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              شرح تراکنش *
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مثلاً: خرید مصالح و سیمان پروژه"
              required
              className={`w-full py-2.5 px-4 rounded-2xl border text-xs font-medium transition-colors ${
                isDark
                  ? 'bg-slate-800/60 border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500'
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-500'
              } focus:outline-none`}
            />
          </div>

          {/* Tags & Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                برچسب‌ها (با ویرگول جدا کنید)
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="مثلاً: پروژه، مصالح"
                className={`w-full py-2.5 px-3 rounded-2xl border text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-slate-800/60 border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-500'
                } focus:outline-none`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                تاریخ
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`w-full py-2.5 px-3 rounded-2xl border text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-slate-800/60 border-slate-700 text-white focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-500'
                } focus:outline-none`}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className={`px-5 py-2.5 rounded-2xl text-xs font-medium transition-colors ${
                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              انصراف
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-2xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/25 transition-all flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>{editingTransaction ? 'ذخیره تغییرات' : 'ثبت تراکنش'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
