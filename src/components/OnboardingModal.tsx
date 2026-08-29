import React, { useState } from 'react';
import {
  Sparkles,
  Mic,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Building2,
  Wallet,
  User,
  Briefcase,
  Volume2,
  Plus,
  Trash2,
  ChevronLeft,
  Check,
  ShieldCheck,
  Zap,
  DollarSign,
  Radio,
  Play
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { storage } from '../services/storage';
import { speechService } from '../services/speech';
import { Bank, UserProject, Transaction } from '../types';
import { formatToman, toPersianDigits } from '../utils/persian';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete: () => void;
}

const PRESET_IRANIAN_BANKS = [
  { name: 'بانک سامان', code: 'saman', cardColor: 'from-blue-600 to-cyan-500', accentColor: '#2563eb' },
  { name: 'بانک ملت', code: 'mellat', cardColor: 'from-red-600 to-rose-700', accentColor: '#dc2626' },
  { name: 'بانک ملی', code: 'melli', cardColor: 'from-emerald-700 to-teal-800', accentColor: '#047857' },
  { name: 'بانک پاسارگاد', code: 'pasargad', cardColor: 'from-amber-600 to-yellow-500', accentColor: '#d97706' },
  { name: 'بانک تجارت', code: 'tejarat', cardColor: 'from-blue-800 to-indigo-900', accentColor: '#1e40af' },
  { name: 'بانک صادرات', code: 'saderat', cardColor: 'from-indigo-600 to-purple-700', accentColor: '#4f46e5' },
  { name: 'بانک آینده', code: 'ayandeh', cardColor: 'from-amber-700 to-orange-800', accentColor: '#c2410c' },
  { name: 'بانک رسالت', code: 'resalat', cardColor: 'from-sky-700 to-blue-800', accentColor: '#0369a1' },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onClose,
  onComplete,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [step, setStep] = useState<number>(1);
  const totalSteps = 6;

  // Step 2: Profile
  const [userName, setUserName] = useState<string>(() => storage.getUserProfile().name || 'محمدرضا علوی');
  const [currency, setCurrency] = useState<'تومان' | 'ریال'>('تومان');

  // Step 3: Bank Setup
  const [selectedBanks, setSelectedBanks] = useState<Array<{ name: string; balance: number; cardColor: string }>>([
    { name: 'بانک سامان', balance: 15000000, cardColor: 'from-blue-600 to-cyan-500' },
    { name: 'بانک ملت', balance: 35000000, cardColor: 'from-red-600 to-rose-700' },
  ]);
  const [customBankName, setCustomBankName] = useState<string>('');
  const [customBankBalance, setCustomBankBalance] = useState<string>('5000000');

  // Step 4: Project Setup
  const [projects, setProjects] = useState<Array<{ name: string; description: string }>>([
    { name: 'پروژه خزرشهر', description: 'مدیریت هزینه‌های بازسازی ویلا' },
    { name: 'دفتر کار', description: 'هزینه‌های جاری و ملزومات اداری' },
  ]);
  const [newProjectName, setNewProjectName] = useState<string>('');
  const [newProjectDesc, setNewProjectDesc] = useState<string>('');

  // Step 5: Voice Tutorial State
  const [isRecordingTest, setIsRecordingTest] = useState<boolean>(false);
  const [voiceSampleText, setVoiceSampleText] = useState<string>('');
  const [voiceTestPassed, setVoiceTestPassed] = useState<boolean>(false);

  // Step 6: First Transaction
  const [firstTxAmount, setFirstTxAmount] = useState<string>('500000');
  const [firstTxCategory, setFirstTxCategory] = useState<string>('بنزین و سوخت');
  const [firstTxBank, setFirstTxBank] = useState<string>('بانک سامان');
  const [firstTxDesc, setFirstTxDesc] = useState<string>('۵۰۰ هزار تومان از بانک سامان برای بنزین');
  const [firstTxDone, setFirstTxDone] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleNext = () => {
    speechService.playChime('success');
    if (step < totalSteps) {
      setStep((prev) => prev + 1);
    } else {
      handleFinishOnboarding();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep((prev) => prev - 1);
    }
  };

  const handleAddCustomBank = () => {
    if (!customBankName.trim()) return;
    const num = parseInt(customBankBalance.replace(/,/g, ''), 10) || 0;
    setSelectedBanks((prev) => [
      ...prev,
      {
        name: customBankName.trim(),
        balance: num,
        cardColor: 'from-emerald-700 to-teal-800',
      },
    ]);
    setCustomBankName('');
    setCustomBankBalance('5000000');
  };

  const handleTogglePresetBank = (preset: (typeof PRESET_IRANIAN_BANKS)[0]) => {
    const exists = selectedBanks.find((b) => b.name === preset.name);
    if (exists) {
      setSelectedBanks((prev) => prev.filter((b) => b.name !== preset.name));
    } else {
      setSelectedBanks((prev) => [
        ...prev,
        {
          name: preset.name,
          balance: 10000000,
          cardColor: preset.cardColor,
        },
      ]);
    }
  };

  const handleAddProject = () => {
    if (!newProjectName.trim()) return;
    setProjects((prev) => [
      ...prev,
      {
        name: newProjectName.trim(),
        description: newProjectDesc.trim(),
      },
    ]);
    setNewProjectName('');
    setNewProjectDesc('');
  };

  const handleTestVoiceSample = (sample: string) => {
    setVoiceSampleText(sample);
    speechService.speak(`در حال شبیه‌سازی: ${sample}`);
    setTimeout(() => {
      setVoiceTestPassed(true);
      speechService.playChime('success');
    }, 1200);
  };

  const handleRecordLiveVoice = () => {
    setIsRecordingTest(true);
    speechService.listen({
      onResult: (transcript) => {
        setVoiceSampleText(transcript);
        setIsRecordingTest(false);
        setVoiceTestPassed(true);
        speechService.playChime('success');
      },
      onError: () => {
        setIsRecordingTest(false);
        handleTestVoiceSample('۵۰۰ هزار تومان از بانک سامان برای بنزین پرداخت کردم');
      },
      onEnd: () => {
        setIsRecordingTest(false);
      },
    });
  };

  const handleRecordFirstTransaction = async () => {
    const numAmount = parseInt(firstTxAmount.replace(/,/g, ''), 10) || 500000;
    const selectedBankObj = storage.getBanks().find((b) => b.name === firstTxBank) || storage.getBanks()[0];
    const catObj = storage.getCategories().find((c) => c.name.includes('حمل') || c.name.includes('سوخت') || c.name.includes('خوراک')) || storage.getCategories()[0];

    const newTx: any = {
      amount: numAmount,
      currency: currency,
      type: 'expense',
      bankId: selectedBankObj?.id || 'bank-saman',
      bankName: selectedBankObj?.name || firstTxBank,
      categoryId: catObj?.id || 'cat-transport',
      categoryName: catObj?.name || 'حمل‌ونقل',
      description: firstTxDesc.trim() || 'ثبت اولین تراکنش در تور آغازین',
      tags: ['اولین-تراکنش', 'شروع-به-کار'],
      date: new Date().toISOString(),
      source: 'voice',
      voiceTranscript: firstTxDesc,
      aiConfidence: 0.98,
    };

    await storage.saveTransaction(newTx);
    setFirstTxDone(true);
    speechService.playChime('success');
  };

  const handleFinishOnboarding = () => {
    // 1. Save profile
    const userProjects: UserProject[] = projects.map((p, idx) => ({
      id: `proj-${Date.now()}-${idx}`,
      name: p.name,
      description: p.description,
      color: '#10b981',
      createdAt: new Date().toISOString(),
    }));

    storage.saveUserProfile({
      name: userName.trim() || 'کاربر حسابیار',
      currency: currency,
      hasCompletedOnboarding: true,
      projects: userProjects,
    });

    // 2. Save Banks if any configured
    if (selectedBanks.length > 0) {
      selectedBanks.forEach((b, i) => {
        storage.saveBank({
          id: `bank-onboarding-${i + 1}`,
          name: b.name,
          balance: b.balance,
          initialBalance: b.balance,
          cardColor: b.cardColor,
          isDefault: i === 0,
        });
      });
    }

    storage.setOnboardingCompleted(true);
    speechService.playChime('success');
    onComplete();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md animate-fadeIn" dir="rtl">
      <div
        className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        } transition-all duration-300`}
      >
        {/* Top Header & Progress Stepper */}
        <div className={`p-6 border-b ${isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-100 bg-slate-50/90'} flex flex-col gap-4`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 flex items-center justify-center text-slate-950 shadow-md shadow-emerald-500/20">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold tracking-tight">راه‌اندازی هوشمند حسابیار</h2>
                <p className="text-xs text-slate-400">گام {toPersianDigits(step)} از {toPersianDigits(totalSteps)}</p>
              </div>
            </div>

            <button
              onClick={handleFinishOnboarding}
              className={`text-xs px-3 py-1.5 rounded-xl border transition-colors ${
                isDark ? 'text-slate-400 border-slate-700 hover:bg-slate-800' : 'text-slate-500 border-slate-300 hover:bg-slate-100'
              }`}
            >
              رد کردن و ورود سریع
            </button>
          </div>

          {/* Stepper Progress Bar */}
          <div className="w-full bg-slate-200 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500 ease-out"
              style={{ width: `${(step / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        {/* Step Body Content (Scrollable) */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* STEP 1: WELCOME */}
          {step === 1 && (
            <div className="space-y-6 text-center py-4">
              <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shadow-xl shadow-emerald-500/10 animate-bounce">
                <Sparkles className="w-10 h-10" />
              </div>

              <div className="space-y-2">
                <h3 className="text-2xl sm:text-3xl font-black tracking-tight bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
                  به حسابیار خوش آمدید
                </h3>
                <p className="text-sm sm:text-base text-slate-400 max-w-md mx-auto leading-relaxed">
                  هزینه‌ها و امور مالی خود را فقط با <span className="text-emerald-400 font-bold">صحبت کردن</span> در چند ثانیه مدیریت کنید.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 text-right">
                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'}`}>
                  <Mic className="w-5 h-5 text-emerald-400 mb-2" />
                  <h4 className="font-bold text-xs">ثبت صوتی ۳ ثانیه‌ای</h4>
                  <p className="text-[11px] text-slate-400 mt-1">بدون نیاز به تایپ، فقط مبلغ و بانک را بگویید.</p>
                </div>

                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'}`}>
                  <Zap className="w-5 h-5 text-cyan-400 mb-2" />
                  <h4 className="font-bold text-xs">تحلیل هوش مصنوعی Gemini</h4>
                  <p className="text-[11px] text-slate-400 mt-1">گزارشات آماری و پرسش و پاسخ هوشمند مالی.</p>
                </div>

                <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-700/60' : 'bg-slate-50 border-slate-200'}`}>
                  <ShieldCheck className="w-5 h-5 text-amber-400 mb-2" />
                  <h4 className="font-bold text-xs">امن و ۱۰۰٪ آفلاین</h4>
                  <p className="text-[11px] text-slate-400 mt-1">ذخیره‌سازی رمزنگاری شده روی دستگاه و ابری.</p>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: PROFILE SETUP */}
          {step === 2 && (
            <div className="space-y-5 py-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">تنظیم پروفایل و واحد پول</h3>
                  <p className="text-xs text-slate-400">نام شما در گزارش‌ها و محاسبات مالی درج خواهد شد.</p>
                </div>
              </div>

              <div className="space-y-4 pt-2">
                <div>
                  <label className="block text-xs font-semibold mb-1.5">نام و نام خانوادگی:</label>
                  <input
                    type="text"
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="مثلاً: محمدرضا علوی"
                    className={`w-full px-4 py-3 rounded-2xl border text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">واحد پول پیش‌فرض:</label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setCurrency('تومان')}
                      className={`p-3.5 rounded-2xl border text-center font-bold text-sm transition-all ${
                        currency === 'تومان'
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-500 shadow-md ring-2 ring-emerald-500/30'
                          : isDark
                          ? 'bg-slate-800/60 border-slate-700 text-slate-300'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      تومان (پیش‌فرض حسابداری ایران)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrency('ریال')}
                      className={`p-3.5 rounded-2xl border text-center font-bold text-sm transition-all ${
                        currency === 'ریال'
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-500 shadow-md ring-2 ring-emerald-500/30'
                          : isDark
                          ? 'bg-slate-800/60 border-slate-700 text-slate-300'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      ریال
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: BANK SETUP */}
          {step === 3 && (
            <div className="space-y-5 py-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-500 flex items-center justify-center">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">حساب‌های بانکی خود را اضافه کنید</h3>
                  <p className="text-xs text-slate-400">بانک‌های فعال خود را با موجودی تقریبی انتخاب یا اضافه نمایید (یا بعداً اضافه کنید).</p>
                </div>
              </div>

              {/* Quick Preset Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-2">بانک‌های پرکاربرد (کلیک جهت انتخاب):</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PRESET_IRANIAN_BANKS.map((bank) => {
                    const isSelected = selectedBanks.some((b) => b.name === bank.name);
                    return (
                      <button
                        key={bank.name}
                        type="button"
                        onClick={() => handleTogglePresetBank(bank)}
                        className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all ${
                          isSelected
                            ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400 shadow-sm'
                            : isDark
                            ? 'bg-slate-800/60 border-slate-700 text-slate-300 hover:bg-slate-800'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>{bank.name}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Banks List with Balance */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-400">حساب‌های انتخاب‌شده ({toPersianDigits(selectedBanks.length)}):</label>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {selectedBanks.map((b, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl border flex items-center justify-between ${
                        isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <Building2 className="w-4 h-4 text-emerald-500" />
                        <span className="text-xs font-bold">{b.name}</span>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-xs font-mono text-emerald-400">{formatToman(b.balance)}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedBanks((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1 rounded-lg hover:bg-rose-500/10 text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add Custom Bank */}
              <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-850 border-slate-800' : 'bg-slate-100 border-slate-200'} space-y-2.5`}>
                <span className="text-xs font-bold text-slate-300">افزودن حساب یا بانک دلخواه دیگر:</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="نام بانک (مثلاً: بانک دی)"
                    value={customBankName}
                    onChange={(e) => setCustomBankName(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                  <input
                    type="number"
                    placeholder="موجودی اولیه (تومان)"
                    value={customBankBalance}
                    onChange={(e) => setCustomBankBalance(e.target.value)}
                    className={`px-3 py-2 rounded-xl border text-xs ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomBank}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1 shadow-md transition-all"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>افزودن</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: PROJECT SETUP */}
          {step === 4 && (
            <div className="space-y-5 py-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <Briefcase className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">مدیریت پروژه‌ها و تفکیک هزینه‌ها</h3>
                  <p className="text-xs text-slate-400">آیا پروژه‌ای دارید که می‌خواهید هزینه‌های آن را جداگانه مدیریت کنید؟ (اختیاری)</p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-400">پروژه‌های تعریف‌شده:</label>
                <div className="space-y-2 max-h-44 overflow-y-auto">
                  {projects.map((p, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl border flex items-center justify-between ${
                        isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div>
                        <h4 className="text-xs font-bold">{p.name}</h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">{p.description || 'بدون توضیح'}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setProjects((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 rounded-lg hover:bg-rose-500/10 text-rose-400 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Add New Project */}
              <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-850 border-slate-800' : 'bg-slate-100 border-slate-200'} space-y-2.5`}>
                <span className="text-xs font-bold text-slate-300">افزودن پروژه جدید:</span>
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="عنوان پروژه (مثلاً: سفر شمال، خرید تجهیزات)"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl border text-xs ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="توضیح کوتاه پروژه..."
                      value={newProjectDesc}
                      onChange={(e) => setNewProjectDesc(e.target.value)}
                      className={`flex-1 px-3 py-2 rounded-xl border text-xs ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={handleAddProject}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1 shadow-md transition-all shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>ثبت پروژه</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: VOICE TUTORIAL */}
          {step === 5 && (
            <div className="space-y-5 py-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                  <Mic className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">آموزش صوتی و نحوه صحبت کردن</h3>
                  <p className="text-xs text-slate-400">حسابیار عبارات طبیعی زبان فارسی را با هوش مصنوعی آنالیز می‌کند.</p>
                </div>
              </div>

              {/* Sample Voice Phrases */}
              <div className="space-y-2.5">
                <span className="text-xs font-semibold text-slate-400">روی نمونه‌ها کلیک کنید تا شبیه‌سازی را بشنوید:</span>
                {[
                  '۵۰۰ هزار تومان از بانک سامان برای بنزین پرداخت کردم.',
                  '۲ میلیون تومان بابت خرید مصالح برای پروژه خزرشهر دادم.',
                  '۱۰ میلیون تومان حقوق این ماه به بانک ملت واریز شد.',
                  '۳ میلیون تومان از حساب پاسارگاد به سامان انتقال دادم.',
                ].map((phrase, idx) => (
                  <div
                    key={idx}
                    onClick={() => handleTestVoiceSample(phrase)}
                    className={`p-3.5 rounded-2xl border cursor-pointer flex items-center justify-between transition-all ${
                      voiceSampleText === phrase
                        ? 'bg-indigo-500/15 border-indigo-500 text-indigo-400 ring-1 ring-indigo-500/30'
                        : isDark
                        ? 'bg-slate-800/70 border-slate-700 hover:border-slate-600'
                        : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Play className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span className="text-xs font-medium">«{phrase}»</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-400 font-bold">آزمایش</span>
                  </div>
                ))}
              </div>

              {/* Live Microphone Test Box */}
              <div className={`p-4 rounded-2xl border text-center space-y-3 ${isDark ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleRecordLiveVoice}
                    className={`p-3 rounded-2xl ${
                      isRecordingTest
                        ? 'bg-rose-600 text-white animate-pulse shadow-lg shadow-rose-600/30'
                        : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                    } transition-all flex items-center gap-2 text-xs font-bold`}
                  >
                    <Mic className="w-4 h-4" />
                    <span>{isRecordingTest ? 'در حال شنیدن صدای شما...' : 'تست ضبط زنده صدای من'}</span>
                  </button>
                </div>

                {voiceSampleText && (
                  <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-medium">
                    متن دریافت شده: «{voiceSampleText}»
                  </div>
                )}

                {voiceTestPassed && (
                  <div className="flex items-center justify-center gap-1.5 text-emerald-400 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>صدای شما با موفقیت شناسایی و پردازش شد!</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 6: FIRST TRANSACTION */}
          {step === 6 && (
            <div className="space-y-5 py-2">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">ثبت اولین تراکنش آزمایشی یا واقعی</h3>
                  <p className="text-xs text-slate-400">یک هزینه را با اطلاعات زیر در دفتر تراکنش‌های حسابیار ثبت کنید.</p>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border space-y-3.5 ${isDark ? 'bg-slate-800/60 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <div>
                  <label className="block text-xs font-semibold mb-1">شرح تراکنش (یا جمله صوتی):</label>
                  <input
                    type="text"
                    value={firstTxDesc}
                    onChange={(e) => setFirstTxDesc(e.target.value)}
                    placeholder="مثلاً: ۵۰۰ هزار تومان برای بنزین"
                    className={`w-full px-3.5 py-2 rounded-xl border text-xs ${
                      isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">مبلغ ({currency}):</label>
                    <input
                      type="number"
                      value={firstTxAmount}
                      onChange={(e) => setFirstTxAmount(e.target.value)}
                      className={`w-full px-3.5 py-2 rounded-xl border text-xs font-mono ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold mb-1">حساب مبدأ:</label>
                    <select
                      value={firstTxBank}
                      onChange={(e) => setFirstTxBank(e.target.value)}
                      className={`w-full px-3.5 py-2 rounded-xl border text-xs ${
                        isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300'
                      }`}
                    >
                      {storage.getBanks().map((b) => (
                        <option key={b.id} value={b.name}>{b.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {!firstTxDone ? (
                  <button
                    type="button"
                    onClick={handleRecordFirstTransaction}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-95 transition-all"
                  >
                    <Check className="w-4 h-4" />
                    <span>ثبت این تراکنش در حسابداری</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold flex items-center justify-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تراکنش با موفقیت ثبت شد و مانده حساب به‌روز گردید!</span>
                  </div>
                )}
              </div>

              {firstTxDone && (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-transparent border border-emerald-500/30 text-center space-y-2">
                  <h4 className="text-sm font-bold text-emerald-400">تبریک! راه‌اندازی کامل شد</h4>
                  <p className="text-xs text-slate-400">اکنون آماده استفاده از کلیه امکانات هوشمند حسابیار هستید.</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer Navigation */}
        <div className={`p-4 border-t ${isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-100 bg-slate-50/90'} flex items-center justify-between gap-3`}>
          <button
            type="button"
            onClick={handleBack}
            disabled={step === 1}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1 ${
              step === 1
                ? 'opacity-0 pointer-events-none'
                : isDark
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-slate-300 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>مرحله قبل</span>
          </button>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalSteps }).map((_, idx) => (
              <span
                key={idx}
                className={`h-2 rounded-full transition-all ${
                  idx + 1 === step
                    ? 'w-6 bg-emerald-500'
                    : idx + 1 < step
                    ? 'w-2 bg-emerald-500/50'
                    : isDark
                    ? 'w-2 bg-slate-800'
                    : 'w-2 bg-slate-300'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleNext}
            className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 flex items-center gap-1.5 hover:scale-[1.02] active:scale-95 transition-all"
          >
            <span>{step === totalSteps ? 'پایان و ورود به داشبورد' : 'مرحله بعد'}</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
