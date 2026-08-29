import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  Square,
  Check,
  Edit3,
  X,
  Sparkles,
  RefreshCw,
  Building2,
  Tag as TagIcon,
  Folder,
  DollarSign,
  FileText,
  Volume2,
  CornerDownLeft,
  AlertCircle,
  HelpCircle,
  CheckCircle2,
  PlusCircle,
  Briefcase,
  Store,
  CreditCard
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useTheme } from '../context/ThemeContext';
import { speechService } from '../services/speech';
import { storage } from '../services/storage';
import { Bank, Category, VoiceDraft, Transaction, VoiceState } from '../types';
import { formatToman, toPersianDigits } from '../utils/persian';

interface VoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTransactionSaved: (tx: Transaction) => void;
}

export const VoiceModal: React.FC<VoiceModalProps> = ({
  isOpen,
  onClose,
  onTransactionSaved,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Voice State Machine
  const [voiceState, setVoiceState] = useState<VoiceState>('IDLE');
  const [currentPrompt, setCurrentPrompt] = useState<string>('مبلغ پرداختی چقدر بود؟');
  const [transcript, setTranscript] = useState<string>('');
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  const [textInput, setTextInput] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEditingManually, setIsEditingManually] = useState<boolean>(false);

  // Partial Draft State
  const [draft, setDraft] = useState<VoiceDraft>({
    amount: null,
    bankName: '',
    bankId: '',
    isNewBank: false,
    description: '',
    categoryName: '',
    categoryId: '',
    isNewCategory: false,
    tags: [],
    isNewTags: [],
    project: '',
    merchant: '',
    paymentType: 'کارت‌خوان',
    type: 'expense',
    rawTranscript: '',
    confidence: 0.95,
  });

  const [conversationHistory, setConversationHistory] = useState<Array<{ role: 'assistant' | 'user'; text: string }>>([]);
  const stopListeningRef = useRef<(() => void) | null>(null);
  const isMountedRef = useRef<boolean>(true);

  const banks = storage.getBanks();
  const categories = storage.getCategories();
  const tags = storage.getTags();

  // Reset and initialize when modal opens
  useEffect(() => {
    isMountedRef.current = true;
    if (isOpen) {
      resetSession();
    } else {
      cleanupAudio();
    }
    return () => {
      isMountedRef.current = false;
      cleanupAudio();
    };
  }, [isOpen]);

  const resetSession = () => {
    cleanupAudio();
    const initialQuestion = 'مبلغ پرداختی چقدر بود؟';
    setCurrentPrompt(initialQuestion);
    setTranscript('');
    setInterimTranscript('');
    setTextInput('');
    setErrorMessage(null);
    setIsEditingManually(false);
    setDraft({
      amount: null,
      bankName: '',
      bankId: '',
      isNewBank: false,
      description: '',
      categoryName: '',
      categoryId: '',
      isNewCategory: false,
      tags: [],
      isNewTags: [],
      project: '',
      merchant: '',
      paymentType: 'کارت‌خوان',
      type: 'expense',
      rawTranscript: '',
      confidence: 0.95,
    });
    setConversationHistory([{ role: 'assistant', text: initialQuestion }]);

    // Step 1: Speak initial question & start listening
    transitionToState('ASK_AMOUNT', initialQuestion);
  };

  const cleanupAudio = () => {
    if (stopListeningRef.current) {
      stopListeningRef.current();
      stopListeningRef.current = null;
    }
    speechService.stopListening();
    speechService.stopSpeaking();
  };

  // State Machine Transition Handler
  const transitionToState = (nextState: VoiceState, speakText?: string) => {
    if (!isMountedRef.current) return;
    setVoiceState(nextState);
    cleanupAudio();

    if (speakText) {
      setCurrentPrompt(speakText);
      speechService.speak(speakText, () => {
        if (!isMountedRef.current) return;
        // After AI finishes speaking the prompt, automatically start listening
        if (nextState === 'ASK_AMOUNT') {
          startListeningFor('LISTEN_AMOUNT');
        } else if (nextState === 'ASK_BANK') {
          startListeningFor('LISTEN_BANK');
        } else if (nextState === 'ASK_REASON') {
          startListeningFor('LISTEN_REASON');
        } else if (nextState === 'CONFIRM') {
          startListeningFor('CONFIRM');
        }
      });
    }
  };

  // Start speech recognition for a specific phase
  const startListeningFor = (targetState: VoiceState) => {
    cleanupAudio();
    setVoiceState(targetState);
    setErrorMessage(null);

    stopListeningRef.current = speechService.listen({
      onResult: (spokenText) => {
        if (!isMountedRef.current) return;
        setTranscript(spokenText);
        setInterimTranscript('');
        handleUserSpeech(spokenText, targetState);
      },
      onInterim: (interim) => {
        if (isMountedRef.current) {
          setInterimTranscript(interim);
        }
      },
      onError: (err) => {
        console.warn('Speech recognition notice:', err);
        if (targetState !== 'CONFIRM') {
          // Speak fallback error guide
          speechService.speak('صدای شما را به‌درستی دریافت نکردم، لطفاً دوباره بگویید.');
        }
      },
      onEnd: () => {
        // Recognition ended
      },
    });
  };

  // Process user speech with Gemini Backend
  const handleUserSpeech = async (inputStr: string, currentState: VoiceState) => {
    const cleanInput = inputStr.trim();
    if (!cleanInput) return;

    cleanupAudio();
    setVoiceState('ANALYZE');
    setErrorMessage(null);

    const updatedHistory = [...conversationHistory, { role: 'user' as const, text: cleanInput }];
    setConversationHistory(updatedHistory);

    // Fast-path client check if user is in CONFIRM state and said "بله" / "تأیید" / "نه"
    if (currentState === 'CONFIRM') {
      const lower = cleanInput.toLowerCase();
      const isPositive = ['بله', 'تایید', 'تأیید', 'ثبت', 'ثبت کن', 'درسته', 'اره', 'آره', 'اوکی', 'حله', 'بزن'].some(w => lower.includes(w));
      const isNegative = ['نه', 'اشتباهه', 'غلطه', 'نه ثبت نکن', 'کنسل', 'لغو', 'نکن'].some(w => lower.includes(w));

      if (isPositive && draft.amount && draft.amount > 0) {
        handleFinalSave();
        return;
      }

      if (isNegative) {
        const askCorrection = 'کدام قسمت را اصلاح کنم؟ مبلغ، بانک یا شرح؟';
        setConversationHistory((prev) => [...prev, { role: 'assistant', text: askCorrection }]);
        transitionToState('ASK_REASON', askCorrection);
        return;
      }
    }

    try {
      const response = await fetch('/api/gemini/parse-expense-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userInput: cleanInput,
          conversationHistory: updatedHistory,
          currentDraft: draft,
          availableBanks: banks,
          availableCategories: categories,
          existingTags: tags,
          currentState,
        }),
      });

      const json = await response.json();

      if (!json.success || !json.data) {
        throw new Error(json.error || 'خطا در پردازش اطلاعات صوتی توسط هوش مصنوعی');
      }

      const res = json.data;

      // Handle user Intent from Gemini
      if (currentState === 'CONFIRM' && res.userIntent === 'confirm' && draft.amount && draft.amount > 0) {
        handleFinalSave();
        return;
      }

      if (currentState === 'CONFIRM' && res.userIntent === 'reject') {
        const askCorrection = 'کدام قسمت را اصلاح کنم؟';
        setConversationHistory((prev) => [...prev, { role: 'assistant', text: askCorrection }]);
        transitionToState('ASK_REASON', askCorrection);
        return;
      }

      // Merge newly extracted fields into draft
      const newAmount = res.amount && res.amount > 0 ? res.amount : draft.amount;
      const newBankName = res.bankName || draft.bankName;
      const newDescription = res.description || draft.description;
      const newCategoryName = res.categoryName || draft.categoryName;
      const newTags = res.tags && res.tags.length > 0 ? res.tags : draft.tags;
      const newProject = res.project || draft.project || '';
      const newMerchant = res.merchant || draft.merchant || '';
      const newPaymentType = res.paymentType || draft.paymentType || 'کارت‌خوان';

      // Match Bank ID
      let matchedBankId = draft.bankId;
      let isNewBank = res.isNewBank || false;
      if (newBankName) {
        const foundBank = banks.find((b) => b.name.toLowerCase().includes(newBankName.toLowerCase()) || newBankName.toLowerCase().includes(b.name.toLowerCase()));
        if (foundBank) {
          matchedBankId = foundBank.id;
          isNewBank = false;
        } else {
          isNewBank = true;
        }
      }

      // Match Category ID
      let matchedCategoryId = draft.categoryId;
      let isNewCategory = res.isNewCategory || false;
      if (newCategoryName) {
        const foundCat = categories.find((c) => c.name.toLowerCase().includes(newCategoryName.toLowerCase()) || newCategoryName.toLowerCase().includes(c.name.toLowerCase()));
        if (foundCat) {
          matchedCategoryId = foundCat.id;
          isNewCategory = false;
        } else {
          isNewCategory = true;
        }
      }

      const updatedDraft: VoiceDraft = {
        amount: newAmount,
        bankName: newBankName,
        bankId: matchedBankId,
        isNewBank,
        description: newDescription,
        categoryName: newCategoryName,
        categoryId: matchedCategoryId,
        isNewCategory,
        tags: newTags,
        isNewTags: res.isNewTags || [],
        project: newProject,
        merchant: newMerchant,
        paymentType: newPaymentType,
        type: res.type || draft.type || 'expense',
        rawTranscript: draft.rawTranscript ? `${draft.rawTranscript} | ${cleanInput}` : cleanInput,
        confidence: res.aiConfidence || 0.95,
        missingFields: res.missingFields || [],
        nextAssistantPrompt: res.nextAssistantPrompt,
        confirmationPrompt: res.confirmationPrompt,
        isAmbiguous: res.isAmbiguous || false,
        ambiguityReason: res.ambiguityReason || undefined,
      };

      setDraft(updatedDraft);

      // Smart State Transition Decision
      const hasAmount = updatedDraft.amount && updatedDraft.amount > 0;
      const hasBank = !!updatedDraft.bankName;
      const hasReason = !!updatedDraft.description;

      if (hasAmount && hasBank && hasReason) {
        // Complete! Step 8: Show Confirmation & speak "این اطلاعات را ثبت کنم؟"
        const confirmSpeech = 'این اطلاعات را ثبت کنم؟';
        setConversationHistory((prev) => [...prev, { role: 'assistant', text: confirmSpeech }]);
        transitionToState('CONFIRM', confirmSpeech);
      } else if (!hasAmount) {
        // Need Amount
        const askAmt = 'مبلغ پرداختی چقدر بود؟';
        setConversationHistory((prev) => [...prev, { role: 'assistant', text: askAmt }]);
        transitionToState('ASK_AMOUNT', askAmt);
      } else if (!hasBank) {
        // Need Bank: Step 3: Ask "از کدام بانک پرداخت کردی؟"
        const askBank = 'از کدام بانک پرداخت کردی؟';
        setConversationHistory((prev) => [...prev, { role: 'assistant', text: askBank }]);
        transitionToState('ASK_BANK', askBank);
      } else if (!hasReason) {
        // Need Reason: Step 4: Ask "برای چه کاری پرداخت کردی؟"
        const askReason = 'برای چه کاری پرداخت کردی؟';
        setConversationHistory((prev) => [...prev, { role: 'assistant', text: askReason }]);
        transitionToState('ASK_REASON', askReason);
      }
    } catch (err: any) {
      console.error('Gemini Voice processing error:', err);
      setErrorMessage(err.message || 'خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.');
      setVoiceState('ERROR');
      speechService.playChime('cancel');
      speechService.speak('متأسفانه متوجه نشدم، لطفاً دوباره بگویید.');
    }
  };

  // Final Confirmation & Save into Firestore (Step 9)
  const handleFinalSave = async () => {
    if (!draft.amount || draft.amount <= 0) {
      setErrorMessage('لطفاً مبلغ معتبری را مشخص فرمایید.');
      return;
    }

    setVoiceState('SAVE');
    cleanupAudio();

    try {
      // 1. If bank is new, create it in database
      let finalBankId = draft.bankId;
      let finalBankName = draft.bankName || 'بانک سامان';

      if (draft.isNewBank && draft.bankName) {
        const newBank = await storage.saveBank({
          id: `bank-${Date.now()}`,
          name: draft.bankName.startsWith('بانک') ? draft.bankName : `بانک ${draft.bankName}`,
          balance: 0,
          cardColor: 'from-emerald-600 to-teal-700',
          accentColor: '#10b981',
          isDefault: false,
        });
        finalBankId = newBank.id;
        finalBankName = newBank.name;
      } else if (!finalBankId) {
        const matched = banks.find((b) => b.name.includes(draft.bankName || '')) || banks[0];
        finalBankId = matched?.id || 'bank-saman';
        finalBankName = matched?.name || 'بانک سامان';
      }

      // 2. If category is new, create it in database
      let finalCategoryId = draft.categoryId;
      let finalCategoryName = draft.categoryName || 'ساختمان و مصالح';

      if (draft.isNewCategory && draft.categoryName) {
        const newCat = await storage.saveCategory({
          id: `cat-${Date.now()}`,
          name: draft.categoryName,
          icon: 'Folder',
          color: '#8b5cf6',
          bgLight: 'rgba(139, 92, 246, 0.15)',
          isCustom: true,
          type: draft.type === 'income' ? 'income' : 'expense',
        });
        finalCategoryId = newCat.id;
        finalCategoryName = newCat.name;
      } else if (!finalCategoryId) {
        const matchedCat = categories.find((c) => c.name.includes(draft.categoryName || '')) || categories[0];
        finalCategoryId = matchedCat?.id || 'cat-building';
        finalCategoryName = matchedCat?.name || 'ساختمان و مصالح';
      }

      // 3. Save Transaction to Firestore
      const savedTx = await storage.saveTransaction({
        userId: 'usr_default',
        amount: draft.amount,
        currency: 'تومان',
        type: draft.type || 'expense',
        bankId: finalBankId,
        bankName: finalBankName,
        categoryId: finalCategoryId,
        categoryName: finalCategoryName,
        description: draft.description || 'ثبت هزینه با دستیار صوتی حسابیار',
        tags: draft.tags && draft.tags.length > 0 ? draft.tags : ['صوتی'],
        project: draft.project || '',
        merchant: draft.merchant || '',
        paymentType: draft.paymentType || 'کارت‌خوان',
        date: new Date().toISOString(),
        source: 'voice',
        voiceTranscript: draft.rawTranscript || transcript || conversationHistory.map((c) => c.text).join(' | '),
        aiConfidence: draft.confidence || 0.98,
      });

      // 4. Success State (Step 10 & Micro-interaction)
      setVoiceState('SUCCESS');
      speechService.playChime('success');
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#10b981', '#06b6d4', '#3b82f6', '#f59e0b'],
      });

      // Speak: «تراکنش با موفقیت ثبت شد.»
      speechService.speak('تراکنش با موفقیت ثبت شد.', () => {
        setTimeout(() => {
          onTransactionSaved(savedTx);
          onClose();
        }, 1200);
      });
    } catch (err: any) {
      console.error('Error saving transaction:', err);
      setErrorMessage('خطا در ذخیره‌سازی تراکنش در دیتابیس.');
      setVoiceState('ERROR');
    }
  };

  // Helper for voice button click
  const handleMicClick = () => {
    if (voiceState.startsWith('LISTEN')) {
      cleanupAudio();
      setVoiceState('ASK_AMOUNT');
    } else if (voiceState === 'CONFIRM') {
      startListeningFor('CONFIRM');
    } else if (voiceState === 'ASK_BANK') {
      startListeningFor('LISTEN_BANK');
    } else if (voiceState === 'ASK_REASON') {
      startListeningFor('LISTEN_REASON');
    } else {
      startListeningFor('LISTEN_AMOUNT');
    }
  };

  const isListeningNow = voiceState.startsWith('LISTEN') || voiceState === 'CONFIRM';

  // Realistic sample voice phrases
  const simulationExamples = [
    'یک میلیون و پانصد هزار تومان از ملت بابت خرید سیمان پروژه خزرشهر پرداخت کردم',
    'یک میلیون و دویست هزار تومان از بانک سامان برای خرید مصالح ساختمانی پروژه خزرشهر',
    'دو میلیون تومان از سامان برای خرید نهال پروژه بابلسر',
    'ششصد و هشتاد هزار تومان از پاسارگاد بابت خرید از پالیز',
    'سیصد و بیست هزار تومان بنزین از کارت ملت',
  ];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className={`relative w-full max-w-xl ${isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'} border rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[94vh] transition-colors`}>
        {/* Header */}
        <div className={`px-6 py-4 border-b ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-slate-200 bg-slate-50/80'} flex items-center justify-between`}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className={`font-bold text-base ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>ثبت صوتی هزینه (Voice Accounting)</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-500 font-bold border border-emerald-500/20">
                  Real-time AI
                </span>
              </div>
              <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                مرحله‌به‌مرحله صوتی یا گفتار یک‌سره هوشمند
              </p>
            </div>
          </div>
          <button
            id="btn-close-voice-modal"
            onClick={onClose}
            className={`p-2 rounded-xl ${isDark ? 'text-slate-400 hover:text-slate-100 hover:bg-slate-800' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'} transition-all`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Active Voice State Badge */}
          <div className="flex items-center justify-center gap-2">
            <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 inline-flex items-center gap-1.5 shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              {voiceState === 'ANALYZE' && '🧠 در حال تحلیل اطلاعات توسط Gemini...'}
              {voiceState.startsWith('LISTEN') && '🎙 در حال گوش دادن به صدای شما...'}
              {voiceState === 'CONFIRM' && '⏳ در انتظار تأیید شما...'}
              {voiceState === 'SAVE' && '💾 در حال ذخیره در Firestore...'}
              {voiceState === 'SUCCESS' && '✓ تراکنش با موفقیت ثبت شد'}
              {voiceState === 'ERROR' && '⚠️ توجه هوش مصنوعی'}
              {voiceState.startsWith('ASK') && 'هوش مصنوعی حسابیار'}
            </span>
          </div>

          {/* Current Question / Prompt Headline */}
          {voiceState !== 'SUCCESS' && (
            <div className="text-center px-4">
              <h2 className={`text-xl sm:text-2xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'} leading-relaxed`}>
                {currentPrompt}
              </h2>
            </div>
          )}

          {/* SUCCESS State View */}
          {voiceState === 'SUCCESS' && (
            <div className="py-8 flex flex-col items-center justify-center text-center space-y-4">
              <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center text-emerald-500 animate-bounce">
                <CheckCircle2 className="w-12 h-12" />
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-black text-emerald-500">تراکنش با موفقیت در Firestore ثبت شد!</h3>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  داشبورد و گزارشات به صورت Real-time به‌روزرسانی شدند.
                </p>
              </div>
            </div>
          )}

          {/* Animated Central Mic & Soundwaves */}
          {voiceState !== 'CONFIRM' && voiceState !== 'SUCCESS' && !isEditingManually && (
            <div className="flex flex-col items-center justify-center py-2 space-y-4">
              <div className="relative flex items-center justify-center">
                {/* Ripples when mic is active */}
                {isListeningNow && (
                  <>
                    <span className="absolute w-36 h-36 rounded-full bg-emerald-500/20 animate-ping opacity-75"></span>
                    <span className="absolute w-48 h-48 rounded-full bg-teal-500/10 animate-pulse"></span>
                  </>
                )}

                {/* Central Button */}
                <button
                  id="btn-voice-mic-trigger"
                  onClick={handleMicClick}
                  className={`relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full flex items-center justify-center transition-all duration-300 ${
                    isListeningNow
                      ? 'bg-emerald-400 text-slate-950 scale-105 shadow-[0_0_50px_rgba(16,185,129,0.5)] ring-4 ring-emerald-400/40'
                      : voiceState === 'ANALYZE' || voiceState === 'SAVE'
                      ? isDark
                        ? 'bg-slate-800 text-emerald-400 animate-pulse border border-emerald-500/40'
                        : 'bg-slate-100 text-emerald-600 animate-pulse border border-emerald-500/40'
                      : 'bg-emerald-500 text-slate-950 hover:scale-105 shadow-[0_0_50px_rgba(16,185,129,0.35)]'
                  }`}
                >
                  {isListeningNow ? (
                    <div className="flex flex-col items-center">
                      <Square className="w-8 h-8 fill-current mb-1" />
                      <span className="text-[10px] font-bold">توقف</span>
                    </div>
                  ) : voiceState === 'ANALYZE' || voiceState === 'SAVE' ? (
                    <RefreshCw className="w-9 h-9 animate-spin" />
                  ) : (
                    <div className="flex flex-col items-center">
                      <Mic className="w-9 h-9 mb-1" />
                      <span className="text-[10px] font-bold">صحبت کنید</span>
                    </div>
                  )}
                </button>
              </div>

              {/* Status and Transcript display */}
              <div className="text-center min-h-[44px] max-w-md mx-auto">
                {isListeningNow && (
                  <div className="space-y-1">
                    <p className="text-xs text-emerald-500 font-medium animate-pulse flex items-center justify-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      در حال ضبط و شنیدن...
                    </p>
                    {interimTranscript && (
                      <p className={`text-sm ${isDark ? 'text-slate-200' : 'text-slate-700'} font-medium italic`}>
                        «{interimTranscript}»
                      </p>
                    )}
                  </div>
                )}
                {voiceState === 'ANALYZE' && (
                  <p className="text-xs text-cyan-500 font-medium animate-pulse">
                    هوش مصنوعی در حال تحلیل مقادیر، بانک، پروژه و دسته‌بندی است...
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Confirmation Screen (Step 8) */}
          {voiceState === 'CONFIRM' && !isEditingManually && (
            <div className={`${isDark ? 'bg-slate-800/80 border-emerald-500/40' : 'bg-slate-50 border-emerald-500/40'} border-2 rounded-2xl p-5 space-y-4 shadow-xl transition-all`}>
              <div className={`flex items-center justify-between border-b ${isDark ? 'border-slate-700/60' : 'border-slate-200'} pb-3`}>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-500 flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-bold text-emerald-500">تأیید اطلاعات تراکنش هوشمند</span>
                </div>
                <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'} font-medium`}>
                  پاسخ صوتی («بله» یا «نه») یا کلیک روی دکمه‌ها
                </span>
              </div>

              {/* Large Amount or Ambiguity Alert Banner */}
              {((draft.amount && draft.amount >= (storage.getUserProfile().largeAmountThreshold || 20000000)) || draft.isAmbiguous) && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2 text-xs text-amber-500 font-medium animate-fadeIn">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">
                      {draft.isAmbiguous ? 'هشدار ابهام در گفتار:' : 'توجه به مبلغ بالا:'}
                    </span>{' '}
                    {draft.ambiguityReason ||
                      `مبلغ تراکنش بیش از ${toPersianDigits((storage.getUserProfile().largeAmountThreshold || 20000000).toLocaleString('fa-IR'))} تومان است. لطفاً پیش از ثبت قطعی دقت فرمایید.`}
                  </div>
                </div>
              )}

              {/* Data Grid with exact labels from user request */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                {/* مبلغ */}
                <div className={`${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'} p-3.5 rounded-xl border flex items-center justify-between shadow-sm`}>
                  <div className={`flex items-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <DollarSign className="w-4 h-4 text-emerald-500" />
                    <span>مبلغ:</span>
                  </div>
                  <span className="font-extrabold text-emerald-500 text-sm sm:text-base">
                    {formatToman(draft.amount)}
                  </span>
                </div>

                {/* بانک */}
                <div className={`${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'} p-3.5 rounded-xl border flex items-center justify-between shadow-sm`}>
                  <div className={`flex items-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <Building2 className="w-4 h-4 text-blue-500" />
                    <span>بانک:</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`font-bold ${isDark ? 'text-slate-100' : 'text-slate-800'}`}>
                      {draft.bankName || 'تعیین نشده'}
                    </span>
                    {draft.isNewBank && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20 font-bold">
                        بانک جدید
                      </span>
                    )}
                  </div>
                </div>

                {/* شرح */}
                <div className={`${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'} p-3.5 rounded-xl border sm:col-span-2 flex flex-col gap-1.5 shadow-sm`}>
                  <div className={`flex items-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <FileText className="w-4 h-4 text-amber-500" />
                    <span>شرح:</span>
                  </div>
                  <p className={`font-medium ${isDark ? 'text-slate-100' : 'text-slate-800'} text-xs sm:text-sm leading-relaxed pr-6`}>
                    {draft.description || 'ثبت هزینه'}
                  </p>
                </div>

                {/* دسته‌بندی */}
                <div className={`${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'} p-3.5 rounded-xl border flex items-center justify-between shadow-sm`}>
                  <div className={`flex items-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <Folder className="w-4 h-4 text-purple-500" />
                    <span>دسته‌بندی:</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-purple-500">
                      {draft.categoryName || 'ساختمان و مصالح'}
                    </span>
                    {draft.isNewCategory && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20 font-bold">
                        پیشنهادی
                      </span>
                    )}
                  </div>
                </div>

                {/* پروژه */}
                <div className={`${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'} p-3.5 rounded-xl border flex items-center justify-between shadow-sm`}>
                  <div className={`flex items-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <Briefcase className="w-4 h-4 text-teal-500" />
                    <span>پروژه:</span>
                  </div>
                  <span className={`font-bold ${isDark ? 'text-teal-400' : 'text-teal-600'}`}>
                    {draft.project || 'ندارد'}
                  </span>
                </div>

                {/* تگ‌ها */}
                <div className={`${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'} p-3.5 rounded-xl border sm:col-span-2 flex flex-col gap-1.5 shadow-sm`}>
                  <div className={`flex items-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <TagIcon className="w-4 h-4 text-cyan-500" />
                    <span>تگ‌ها:</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pr-6">
                    {draft.tags && draft.tags.length > 0 ? (
                      draft.tags.map((t, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-0.5 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-300 border border-cyan-500/20 text-xs font-medium"
                        >
                          #{t}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-400 text-xs">بدون تگ</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Voice Prompt Bar */}
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-300 text-xs sm:text-sm font-medium">
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>بگویید «بله» یا «تأیید» تا ثبت شود، یا «نه» برای اصلاح.</span>
                </div>
                <button
                  onClick={() => speechService.speak('این اطلاعات را ثبت کنم؟')}
                  className="p-1.5 rounded-lg text-emerald-500 hover:bg-emerald-500/20 transition-all"
                  title="خواندن صوتی"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>

              {/* Action Buttons: Confirm, Edit, Cancel */}
              <div className="grid grid-cols-3 gap-2.5 pt-2">
                <button
                  id="btn-confirm-voice-tx"
                  onClick={handleFinalSave}
                  className="py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-500/25 flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>تأیید و ثبت</span>
                </button>
                <button
                  id="btn-edit-voice-tx"
                  onClick={() => setIsEditingManually(true)}
                  className={`py-3 px-4 rounded-xl ${isDark ? 'bg-slate-700 hover:bg-slate-600 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'} font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer`}
                >
                  <Edit3 className="w-4 h-4" />
                  <span>ویرایش</span>
                </button>
                <button
                  id="btn-cancel-voice-tx"
                  onClick={onClose}
                  className={`py-3 px-4 rounded-xl border ${isDark ? 'border-slate-700 hover:bg-slate-800 text-slate-400 hover:text-slate-200' : 'border-slate-300 hover:bg-slate-100 text-slate-600'} font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer`}
                >
                  <X className="w-4 h-4" />
                  <span>لغو</span>
                </button>
              </div>
            </div>
          )}

          {/* Manual Edit Screen */}
          {isEditingManually && (
            <div className={`${isDark ? 'bg-slate-800/90 border-slate-700' : 'bg-slate-50 border-slate-200'} border rounded-2xl p-5 space-y-4`}>
              <h4 className={`font-bold text-sm ${isDark ? 'text-slate-200' : 'text-slate-800'} flex items-center gap-2`}>
                <Edit3 className="w-4 h-4 text-emerald-500" />
                ویرایش اطلاعات تراکنش
              </h4>
              <div className="space-y-3 text-xs sm:text-sm">
                <div>
                  <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>مبلغ (تومان):</label>
                  <input
                    type="number"
                    value={draft.amount || ''}
                    onChange={(e) => setDraft({ ...draft, amount: parseFloat(e.target.value) || 0 })}
                    className={`w-full ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'} border rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500`}
                  />
                </div>

                <div>
                  <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>بانک:</label>
                  <select
                    value={draft.bankId}
                    onChange={(e) => {
                      const selected = banks.find((b) => b.id === e.target.value);
                      setDraft({ ...draft, bankId: e.target.value, bankName: selected?.name || '', isNewBank: false });
                    }}
                    className={`w-full ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'} border rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500`}
                  >
                    {banks.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>شرح پرداخت:</label>
                  <input
                    type="text"
                    value={draft.description || ''}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    className={`w-full ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'} border rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500`}
                  />
                </div>

                <div>
                  <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>پروژه:</label>
                  <input
                    type="text"
                    value={draft.project || ''}
                    onChange={(e) => setDraft({ ...draft, project: e.target.value })}
                    className={`w-full ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'} border rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500`}
                  />
                </div>

                <div>
                  <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1 font-medium`}>دسته‌بندی:</label>
                  <select
                    value={draft.categoryId}
                    onChange={(e) => {
                      const selected = categories.find((c) => c.id === e.target.value);
                      setDraft({ ...draft, categoryId: e.target.value, categoryName: selected?.name || '', isNewCategory: false });
                    }}
                    className={`w-full ${isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'} border rounded-xl px-3 py-2 focus:outline-none focus:border-emerald-500`}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => setIsEditingManually(false)}
                    className="flex-1 py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs"
                  >
                    بازگشت به پیش‌نمایش
                  </button>
                  <button
                    onClick={handleFinalSave}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md"
                  >
                    ذخیره و ثبت در دیتابیس
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Text Input / Type fallback and Simulation Chips */}
          {voiceState !== 'CONFIRM' && voiceState !== 'SUCCESS' && !isEditingManually && (
            <div className="space-y-3 pt-2">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (textInput.trim()) {
                    handleUserSpeech(textInput, voiceState);
                    setTextInput('');
                  }
                }}
                className="relative"
              >
                <input
                  id="input-voice-text-fallback"
                  type="text"
                  placeholder="یا پاسخ خود را اینجا بنویسید (مثلاً: یک میلیون و دویست از سامان بابت سیمان خزرشهر)..."
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  disabled={voiceState === 'ANALYZE' || voiceState === 'SAVE'}
                  className={`w-full ${
                    isDark ? 'bg-slate-800/80 border-slate-700 text-slate-100 placeholder-slate-500' : 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
                  } border rounded-2xl pl-12 pr-4 py-3 text-xs sm:text-sm focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/40`}
                />
                <button
                  type="submit"
                  disabled={!textInput.trim() || voiceState === 'ANALYZE' || voiceState === 'SAVE'}
                  className="absolute left-2 top-2 p-2 rounded-xl bg-emerald-600 text-white disabled:opacity-40 hover:bg-emerald-500 transition-all cursor-pointer"
                >
                  <CornerDownLeft className="w-4 h-4" />
                </button>
              </form>

              {/* Quick Simulation Chips */}
              <div className="space-y-1.5">
                <span className={`text-[11px] ${isDark ? 'text-slate-500' : 'text-slate-400'} font-medium block`}>
                  جملات نمونه جهت تست سریع مکالمه صوتی:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {simulationExamples.map((ex, i) => (
                    <button
                      key={i}
                      onClick={() => handleUserSpeech(ex, voiceState)}
                      disabled={voiceState === 'ANALYZE' || voiceState === 'SAVE'}
                      className={`text-[11px] px-2.5 py-1 rounded-lg ${
                        isDark
                          ? 'bg-slate-800/60 border-slate-700/60 text-slate-300 hover:text-emerald-300 hover:border-emerald-500/40 hover:bg-slate-800'
                          : 'bg-slate-100 border-slate-200 text-slate-600 hover:text-emerald-600 hover:border-emerald-400 hover:bg-slate-200'
                      } border transition-all text-right cursor-pointer`}
                    >
                      «{ex}»
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Error message */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
