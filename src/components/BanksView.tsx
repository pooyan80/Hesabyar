import React, { useState } from 'react';
import {
  Building2,
  Plus,
  CreditCard,
  Edit3,
  Trash2,
  Check,
  X,
  Wallet,
  TrendingDown,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Bank, Transaction } from '../types';
import { formatToman, toPersianDigits } from '../utils/persian';
import { EmptyState } from './EmptyState';

interface BanksViewProps {
  banks: Bank[];
  transactions: Transaction[];
  onSaveBank: (bank: Bank) => void;
  onDeleteBank: (id: string) => Promise<boolean> | boolean;
}

export const BanksView: React.FC<BanksViewProps> = ({
  banks,
  transactions,
  onSaveBank,
  onDeleteBank,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [editingBank, setEditingBank] = useState<Bank | null>(null);
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [name, setName] = useState<string>('');
  const [balance, setBalance] = useState<number>(0);
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [cardColor, setCardColor] = useState<string>('from-blue-600 to-cyan-500');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const colorPresets = [
    { label: 'آبی اقیانوسی', value: 'from-blue-600 to-cyan-500' },
    { label: 'قرمز ملت', value: 'from-red-600 to-rose-700' },
    { label: 'سبز ملی', value: 'from-emerald-700 to-teal-800' },
    { label: 'طلایی پاسارگاد', value: 'from-amber-600 to-yellow-500' },
    { label: 'سرمه‌ای تجارت', value: 'from-blue-800 to-indigo-900' },
    { label: 'بنفش صادرات', value: 'from-indigo-600 to-purple-700' },
    { label: 'نارنجی آینده', value: 'from-amber-700 to-orange-800' },
    { label: 'سبز کشاورزی', value: 'from-green-700 to-emerald-900' },
  ];

  const handleOpenAdd = () => {
    setName('');
    setBalance(10000000);
    setAccountNumber('۶۰۳۷-****-****-****');
    setCardColor('from-blue-600 to-cyan-500');
    setEditingBank(null);
    setIsAdding(true);
    setErrorMsg(null);
  };

  const handleOpenEdit = (b: Bank) => {
    setEditingBank(b);
    setName(b.name);
    setBalance(b.balance);
    setAccountNumber(b.accountNumber || '');
    setCardColor(b.cardColor || 'from-blue-600 to-cyan-500');
    setIsAdding(true);
    setErrorMsg(null);
  };

  const handleSave = () => {
    if (!name.trim()) {
      setErrorMsg('لطفاً نام بانک را وارد کنید.');
      return;
    }

    const newBank: Bank = {
      id: editingBank ? editingBank.id : `bank-${Date.now()}`,
      name: name.trim(),
      balance: balance || 0,
      accountNumber: accountNumber.trim(),
      cardColor,
      isDefault: editingBank?.isDefault || false,
    };

    onSaveBank(newBank);
    setIsAdding(false);
    setEditingBank(null);
  };

  const totalBalance = banks.reduce((sum, b) => sum + (b.balance || 0), 0);

  return (
    <div className="space-y-6 pb-20 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div
        className={`${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        } border rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl transition-colors`}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className={`text-xl sm:text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>
              حساب‌ها و کارت‌های بانکی
            </h2>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/20 font-semibold">
              {toPersianDigits(banks.length)} حساب
            </span>
          </div>
          <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            موجودی کل حساب‌ها: <strong className="text-emerald-500 font-extrabold">{formatToman(totalBalance)}</strong>
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs sm:text-sm font-bold shadow-lg shadow-blue-600/20 flex items-center gap-2 transition-all active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>افزودن حساب جدید</span>
        </button>
      </div>

      {/* Bank Cards Grid */}
      {banks.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="هیچ حساب بانکی ثبت نشده است"
          description="برای مدیریت موجودی‌ها، ثبت تراکنش‌ها و انتقال وجه، اولین حساب بانکی یا کیف پول خود را اضافه نمایید."
          primaryActionLabel="افزودن اولین حساب بانکی"
          onPrimaryAction={handleOpenAdd}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {banks.map((bank) => {
            const bankTxCount = transactions.filter((t) => t.bankId === bank.id || t.bankName === bank.name).length;
            return (
              <div
                key={bank.id}
                className={`${
                  isDark ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300 shadow-sm'
                } border rounded-3xl p-6 space-y-4 shadow-xl flex flex-col justify-between group transition-all`}
              >
                {/* Visual Debit Card */}
                <div
                  className={`p-5 rounded-2xl bg-gradient-to-br ${bank.cardColor} text-white shadow-xl space-y-4 relative overflow-hidden`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-5 h-5 opacity-90" />
                      <span className="font-bold text-sm sm:text-base">{bank.name}</span>
                    </div>
                    <CreditCard className="w-5 h-5 opacity-80" />
                  </div>

                  <div className="py-2">
                    <span className="text-[11px] opacity-80 block">موجودی فعلی:</span>
                    <span className="text-xl sm:text-2xl font-black tracking-tight drop-shadow-sm">
                      {formatToman(bank.balance)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs tracking-wider opacity-85 font-mono" dir="ltr">
                    <span>{bank.accountNumber || '**** **** **** ****'}</span>
                  </div>
                </div>

                {/* Bank Metadata & Actions */}
                <div className={`flex items-center justify-between pt-1 text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  <span>
                    تعداد تراکنش‌های ثبت‌شده: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{toPersianDigits(bankTxCount)}</strong>
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleOpenEdit(bank)}
                      className={`p-2 rounded-xl ${
                        isDark ? 'bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                      } transition-all`}
                      title="ویرایش بانک"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDeleteBank(bank.id)}
                      className={`p-2 rounded-xl ${
                        isDark ? 'bg-slate-800 text-slate-400 hover:text-rose-400 hover:bg-rose-950/40' : 'bg-slate-100 text-slate-400 hover:text-rose-600 hover:bg-rose-100'
                      } transition-all`}
                      title="حذف بانک"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Bank Modal */}
      {isAdding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className={`w-full max-w-md ${isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'} border rounded-3xl p-6 shadow-2xl space-y-4`}>
            <div className={`flex items-center justify-between border-b ${isDark ? 'border-slate-800' : 'border-slate-200'} pb-3`}>
              <h3 className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                {editingBank ? 'ویرایش اطلاعات بانک' : 'افزودن حساب بانکی جدید'}
              </h3>
              <button onClick={() => setIsAdding(false)} className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-slate-700'}`}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs sm:text-sm">
              <div>
                <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1`}>نام بانک:</label>
                <input
                  type="text"
                  placeholder="مثلاً: بانک سامان، بانک ملت..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-blue-500`}
                />
              </div>

              <div>
                <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1`}>موجودی اولیه (تومان):</label>
                <input
                  type="number"
                  placeholder="موجودی به تومان"
                  value={balance || ''}
                  onChange={(e) => setBalance(parseFloat(e.target.value) || 0)}
                  className={`w-full ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-blue-500`}
                />
              </div>

              <div>
                <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1`}>شماره کارت / شبا (اختیاری):</label>
                <input
                  type="text"
                  placeholder="۶۰۳۷-****-****-****"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className={`w-full ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-blue-500`}
                />
              </div>

              <div>
                <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1.5`}>طرح رنگ کارت:</label>
                <div className="grid grid-cols-4 gap-2">
                  {colorPresets.map((c, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setCardColor(c.value)}
                      className={`h-9 rounded-xl bg-gradient-to-r ${c.value} border-2 transition-all ${
                        cardColor === c.value ? 'border-blue-500 scale-105 shadow-md ring-2 ring-blue-400' : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex gap-2.5 pt-3">
                <button
                  onClick={handleSave}
                  className="flex-1 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-blue-600/30 transition-all"
                >
                  ذخیره حساب
                </button>
                <button
                  onClick={() => setIsAdding(false)}
                  className={`py-3 px-5 rounded-xl ${
                    isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-400' : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                  } font-semibold text-xs sm:text-sm transition-all`}
                >
                  انصراف
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
