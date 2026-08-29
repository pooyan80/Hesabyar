import React, { useState, useEffect } from 'react';
import {
  MessageSquarePlus,
  Bug,
  Lightbulb,
  HeartHandshake,
  Send,
  X,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  Clock,
  Trash2,
  Info
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { storage } from '../services/storage';
import { speechService } from '../services/speech';
import { BetaFeedback, FeedbackType, BugSeverity, APP_VERSION } from '../types';
import { toPersianDigits } from '../utils/persian';

interface BetaFeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPageName?: string;
}

export const BetaFeedbackModal: React.FC<BetaFeedbackModalProps> = ({
  isOpen,
  onClose,
  currentPageName = 'داشبورد',
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState<'new' | 'history'>('new');
  const [feedbackType, setFeedbackType] = useState<FeedbackType>('bug');
  const [severity, setSeverity] = useState<BugSeverity>('medium');
  const [title, setTitle] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [contactInfo, setContactInfo] = useState<string>('');
  const [feedbacks, setFeedbacks] = useState<BetaFeedback[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitSuccess, setSubmitSuccess] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setFeedbacks(storage.getBetaFeedbacks());
      setSubmitSuccess(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;

    setIsSubmitting(true);
    try {
      await storage.saveBetaFeedback({
        type: feedbackType,
        title: title.trim() || (feedbackType === 'bug' ? 'گزارش باگ سیستم' : 'پیشنهاد کاربر'),
        message: message.trim(),
        severity: feedbackType === 'bug' ? severity : undefined,
        currentPage: currentPageName,
        appVersion: APP_VERSION,
        contactInfo: contactInfo.trim() || undefined,
      });

      speechService.playChime('success');
      setFeedbacks(storage.getBetaFeedbacks());
      setSubmitSuccess(true);
      setTitle('');
      setMessage('');
      setContactInfo('');
      setTimeout(() => {
        setSubmitSuccess(false);
        setActiveTab('history');
      }, 1200);
    } catch (err) {
      console.error('Error submitting feedback:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    await storage.deleteBetaFeedback(id);
    setFeedbacks(storage.getBetaFeedbacks());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm animate-fadeIn" dir="rtl">
      <div
        className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          isDark ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Header */}
        <div className={`p-5 border-b flex items-center justify-between ${isDark ? 'border-slate-800 bg-slate-900/90' : 'border-slate-100 bg-slate-50/90'}`}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-400 text-slate-950 flex items-center justify-center shadow-md">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">بازخورد و گزارش باگ نسخه بتا</h2>
              <p className="text-xs text-slate-400">ارسال نظرات، ایرادات و پیشنهادها مستقیماً به تیم حسابیار</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className={`p-2 rounded-xl transition-colors ${
              isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className={`px-5 pt-3 border-b flex gap-4 ${isDark ? 'border-slate-800' : 'border-slate-100'}`}>
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className={`pb-2.5 text-xs font-bold transition-all relative ${
              activeTab === 'new'
                ? 'text-emerald-500 border-b-2 border-emerald-500'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            ارسال بازخورد جدید
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`pb-2.5 text-xs font-bold transition-all relative flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'text-emerald-500 border-b-2 border-emerald-500'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>سوابق ارسال‌شده</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-700 text-slate-300">
              {toPersianDigits(feedbacks.length)}
            </span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {activeTab === 'new' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Feedback Type Selector */}
              <div>
                <label className="block text-xs font-semibold mb-2">نوع بازخورد:</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setFeedbackType('bug')}
                    className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                      feedbackType === 'bug'
                        ? 'bg-rose-500/15 border-rose-500 text-rose-400 ring-2 ring-rose-500/20'
                        : isDark
                        ? 'bg-slate-800/60 border-slate-700 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <Bug className="w-4 h-4" />
                    <span className="text-xs font-bold">گزارش باگ</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFeedbackType('feature')}
                    className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                      feedbackType === 'feature'
                        ? 'bg-amber-500/15 border-amber-500 text-amber-400 ring-2 ring-amber-500/20'
                        : isDark
                        ? 'bg-slate-800/60 border-slate-700 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <Lightbulb className="w-4 h-4" />
                    <span className="text-xs font-bold">پیشنهاد امکان جدید</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFeedbackType('general')}
                    className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                      feedbackType === 'general'
                        ? 'bg-blue-500/15 border-blue-500 text-blue-400 ring-2 ring-blue-500/20'
                        : isDark
                        ? 'bg-slate-800/60 border-slate-700 text-slate-300'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <HeartHandshake className="w-4 h-4" />
                    <span className="text-xs font-bold">نظر و تجربه کاربری</span>
                  </button>
                </div>
              </div>

              {/* Bug Severity (if bug) */}
              {feedbackType === 'bug' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold">شدت باگ / اختلال:</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { key: 'low', label: 'کم (جزئی)', color: 'border-slate-500 text-slate-400' },
                      { key: 'medium', label: 'متوسط', color: 'border-yellow-500 text-yellow-400' },
                      { key: 'high', label: 'زیاد', color: 'border-orange-500 text-orange-400' },
                      { key: 'critical', label: 'بحرانی (خرابی)', color: 'border-rose-500 text-rose-500 font-bold' },
                    ].map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => setSeverity(s.key as BugSeverity)}
                        className={`p-2 rounded-xl border text-[11px] text-center transition-all ${
                          severity === s.key
                            ? 'bg-rose-500/20 border-rose-500 font-bold'
                            : isDark
                            ? 'bg-slate-800/40 border-slate-700 text-slate-400'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Title */}
              <div>
                <label className="block text-xs font-semibold mb-1">عنوان خلاصه:</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={feedbackType === 'bug' ? 'مثلاً: عدم تفکیک انتقال بین حساب‌ها' : 'مثلاً: افزودن بودجه‌بندی هفتگی'}
                  className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {/* Message */}
              <div>
                <label className="block text-xs font-semibold mb-1">شرح دقیق و مراحل تکرار (بدون وارد کردن اطلاعات مالی شخصی):</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="توضیح دهید چه اتفاقی افتاد و چه انتظاری داشتید..."
                  className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs leading-relaxed ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {/* Contact Info (Optional) */}
              <div>
                <label className="block text-xs font-semibold mb-1">اطلاعات تماس جهت پیگیری (اختیاری):</label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder="شماره تماس، آیدی تلگرام یا ایمیل..."
                  className={`w-full px-3.5 py-2 rounded-2xl border text-xs ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
              </div>

              {/* Data Safety Notice */}
              <div className={`p-3 rounded-2xl border flex items-start gap-2.5 ${isDark ? 'bg-emerald-950/20 border-emerald-900/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <p className="text-[11px] leading-relaxed">
                  <strong>تعهد امنیت داده:</strong> هیچ‌گونه اطلاعات مالی حساس، موجودی بانک‌ها یا تراکنش‌های شخصی شما به همراه بازخورد ارسال نمی‌شود. صرفاً نسخه اپلیکیشن ({APP_VERSION}) و صفحه جاری ({currentPageName}) ضمیمه می‌گردد.
                </p>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting || !message.trim()}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 hover:scale-[1.01] active:scale-95 transition-all disabled:opacity-50"
              >
                {submitSuccess ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>بازخورد شما با موفقیت ثبت شد. متشکریم!</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>{isSubmitting ? 'در حال ارسال امن...' : 'ارسال بازخورد به تیم توسعه'}</span>
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              {feedbacks.length === 0 ? (
                <div className="text-center py-10 space-y-2">
                  <Info className="w-8 h-8 mx-auto text-slate-500" />
                  <p className="text-xs text-slate-400 font-medium">هنوز هیچ بازخوردی ثبت نکرده‌اید.</p>
                </div>
              ) : (
                feedbacks.map((fb) => (
                  <div
                    key={fb.id}
                    className={`p-3.5 rounded-2xl border space-y-2 ${
                      isDark ? 'bg-slate-800/80 border-slate-700' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {fb.type === 'bug' && <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 font-bold">باگ</span>}
                        {fb.type === 'feature' && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-bold">پیشنهاد</span>}
                        {fb.type === 'general' && <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 font-bold">نظر</span>}
                        <h4 className="text-xs font-bold">{fb.title}</h4>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(fb.timestamp).toLocaleDateString('fa-IR')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteFeedback(fb.id)}
                          className="p-1 rounded-lg hover:bg-rose-500/10 text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{fb.message}</p>

                    <div className="flex items-center gap-3 text-[10px] text-slate-400 pt-1 border-t border-slate-700/50">
                      <span>صفحه: {fb.currentPage}</span>
                      <span>•</span>
                      <span>نسخه: {fb.appVersion}</span>
                      {fb.severity && (
                        <>
                          <span>•</span>
                          <span className="text-rose-400">شدت: {fb.severity}</span>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
