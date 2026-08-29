import React, { useState } from 'react';
import { X, ArrowLeftRight, Check, AlertCircle, Building2, Calendar, FileText } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Bank, Transaction } from '../types';
import { formatToman } from '../utils/persian';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  banks: Bank[];
  onSave: (tx: Omit<Transaction, 'id' | 'createdAt'>) => void;
  defaultSourceBankId?: string;
}

export const TransferModal: React.FC<TransferModalProps> = ({
  isOpen,
  onClose,
  banks,
  onSave,
  defaultSourceBankId,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [fromBankId, setFromBankId] = useState<string>(defaultSourceBankId || banks[0]?.id || '');
  const [toBankId, setToBankId] = useState<string>(() => {
    const other = banks.find((b) => b.id !== (defaultSourceBankId || banks[0]?.id));
    return other?.id || banks[1]?.id || '';
  });
  const [amount, setAmount] = useState<number | ''>('');
  const [description, setDescription] = useState<string>('');
  const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const fromBank = banks.find((b) => b.id === fromBankId);
  const toBank = banks.find((b) => b.id === toBankId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      setErrorMsg('لطفاً مبلغ انتقال را به درستی وارد کنید.');
      return;
    }
    if (!fromBankId || !toBankId || fromBankId === toBankId) {
      setErrorMsg('بانک مبدا و مقصد نباید یکسان باشند.');
      return;
    }

    onSave({
      userId: 'usr_default',
      amount: Number(amount),
      currency: 'تومان',
      type: 'transfer',
      bankId: fromBank?.id || fromBankId,
      bankName: fromBank?.name || 'بانک مبدا',
      toBankId: toBank?.id || toBankId,
      toBankName: toBank?.name || 'بانک مقصد',
      categoryId: 'cat-banking',
      categoryName: 'مالی و بانکی',
      description: description.trim() || `انتقال وجه از ${fromBank?.name} به ${toBank?.name}`,
      tags: ['انتقال', 'جابجایی_حساب'],
      date: new Date(date || Date.now()).toISOString(),
      source: 'manual',
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className={`w-full max-w-lg ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        } border rounded-3xl p-6 shadow-2xl space-y-5 transition-colors`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between border-b ${isDark ? 'border-slate-800' : 'border-slate-200'} pb-3.5`}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                انتقال وجه بین حساب‌ها
              </h3>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                جابجایی داخلی موجودی بدون اثرگذاری روی هزینه‌ها و درآمدهای کل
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

        <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
          {/* Source and Target Banks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>
                از حساب (مبدا):
              </label>
              <select
                value={fromBankId}
                onChange={(e) => setFromBankId(e.target.value)}
                className={`w-full ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                } border rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-blue-500`}
              >
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({formatToman(b.balance)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>
                به حساب (مقصد):
              </label>
              <select
                value={toBankId}
                onChange={(e) => setToBankId(e.target.value)}
                className={`w-full ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                } border rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-blue-500`}
              >
                {banks.map((b) => (
                  <option key={b.id} value={b.id} disabled={b.id === fromBankId}>
                    {b.name} ({formatToman(b.balance)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>
              مبلغ انتقال (تومان):
            </label>
            <div className="relative">
              <input
                type="number"
                placeholder="مثلاً: ۵,۰۰۰,۰۰۰"
                value={amount}
                onChange={(e) => setAmount(e.target.value ? parseFloat(e.target.value) : '')}
                className={`w-full ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                } border rounded-xl px-3.5 py-2.5 font-bold text-base focus:outline-none focus:border-blue-500`}
                required
              />
              {amount && Number(amount) > 0 && (
                <span className="absolute left-3 top-3 text-xs text-blue-500 font-semibold">
                  {formatToman(Number(amount))}
                </span>
              )}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>
              شرح یا علت جابجایی (اختیاری):
            </label>
            <input
              type="text"
              placeholder="مثلاً: تأمین موجودی برای پاس کردن چک"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={`w-full ${
                isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              } border rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-blue-500`}
            />
          </div>

          {/* Date */}
          <div>
            <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>تاریخ:</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`w-full ${
                isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
              } border rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-blue-500 text-left`}
              dir="ltr"
            />
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex gap-2.5 pt-3">
            <button
              type="submit"
              className="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>ثبت انتقال حساب</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className={`py-3 px-5 rounded-xl ${
                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-400' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              } font-semibold text-xs sm:text-sm transition-all`}
            >
              انصراف
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
