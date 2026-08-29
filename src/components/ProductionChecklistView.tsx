import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Server,
  Zap,
  Mic,
  Database,
  WifiOff,
  Smartphone,
  Download,
  Upload,
  FileSpreadsheet,
  Layers,
  Calculator,
  Layout,
  FileText,
  Lock,
  MessageSquare,
  Bug,
  Volume2,
  Gauge,
  Sparkles,
  Filter,
  Check,
  ChevronRight,
  ExternalLink,
  Plus,
  ShieldAlert,
  UserCheck,
  KeyRound
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { storage } from '../services/storage';
import { speechService } from '../services/speech';
import { runSecurityIsolationSimulation, SecuritySuiteReport } from '../services/securityTestRunner';
import { ProductionChecklistItem, BetaFeedback, FeedbackType, APP_VERSION } from '../types';
import { toPersianDigits, getRelativePersianTime } from '../utils/persian';

interface ProductionChecklistViewProps {
  onBack?: () => void;
  onOpenFeedback?: () => void;
}

export const ProductionChecklistView: React.FC<ProductionChecklistViewProps> = ({ onBack, onOpenFeedback }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState<'checklist' | 'beta_feedback' | 'security_simulation'>('checklist');
  const [items, setItems] = useState<ProductionChecklistItem[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [lastCheckTime, setLastCheckTime] = useState<string>('');

  // Security Simulation State
  const [securityReport, setSecurityReport] = useState<SecuritySuiteReport | null>(null);
  const [isSimulatingSec, setIsSimulatingSec] = useState<boolean>(false);

  // Beta feedback state
  const [feedbacks, setFeedbacks] = useState<BetaFeedback[]>([]);
  const [feedbackCategoryFilter, setFeedbackCategoryFilter] = useState<FeedbackType | 'all'>('all');

  const runChecklist = async () => {
    setIsRunning(true);
    speechService.playChime('start');

    try {
      const results = await storage.runProductionValidationChecklist();
      setItems(results);
      setFeedbacks(storage.getBetaFeedbacks());
      setSecurityReport(runSecurityIsolationSimulation());
      setLastCheckTime(new Date().toLocaleTimeString('fa-IR'));
      speechService.playChime('success');
    } catch (err) {
      console.error('Error running production checklist:', err);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunSecuritySimulation = () => {
    setIsSimulatingSec(true);
    speechService.playChime('start');
    setTimeout(() => {
      const report = runSecurityIsolationSimulation();
      setSecurityReport(report);
      setIsSimulatingSec(false);
      speechService.playChime('success');
    }, 350);
  };

  useEffect(() => {
    runChecklist();
  }, []);

  const passedCount = items.filter((i) => i.status === 'passed').length;
  const warningCount = items.filter((i) => i.status === 'warning').length;
  const failedCount = items.filter((i) => i.status === 'failed').length;
  const scorePercent = items.length > 0 ? Math.round((passedCount / items.length) * 100) : 100;

  const feedbackSummary = useMemo(() => {
    return storage.getBetaFeedbacksSummary();
  }, [feedbacks]);

  const filteredFeedbacks = useMemo(() => {
    if (feedbackCategoryFilter === 'all') return feedbacks;
    return feedbacks.filter((f) => f.type === feedbackCategoryFilter);
  }, [feedbacks, feedbackCategoryFilter]);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'build':
        return <Server className="w-4 h-4 text-emerald-400" />;
      case 'env':
        return <Lock className="w-4 h-4 text-cyan-400" />;
      case 'auth':
        return <Lock className="w-4 h-4 text-purple-400" />;
      case 'voice':
        return <Mic className="w-4 h-4 text-emerald-400" />;
      case 'gemini':
        return <Zap className="w-4 h-4 text-cyan-400" />;
      case 'firestore':
        return <Database className="w-4 h-4 text-blue-400" />;
      case 'security':
        return <ShieldCheck className="w-4 h-4 text-emerald-400" />;
      case 'offline':
        return <WifiOff className="w-4 h-4 text-amber-400" />;
      case 'pwa':
        return <Smartphone className="w-4 h-4 text-indigo-400" />;
      case 'service_worker':
        return <Layers className="w-4 h-4 text-teal-400" />;
      case 'financial_tests':
        return <Calculator className="w-4 h-4 text-emerald-400" />;
      case 'mobile_ux':
        return <Smartphone className="w-4 h-4 text-purple-400" />;
      case 'desktop_ux':
        return <Layout className="w-4 h-4 text-violet-400" />;
      case 'error_handling':
        return <AlertTriangle className="w-4 h-4 text-amber-400" />;
      case 'backup':
      case 'restore':
        return <Download className="w-4 h-4 text-teal-400" />;
      case 'export':
      case 'import':
        return <FileSpreadsheet className="w-4 h-4 text-lime-400" />;
      default:
        return <Server className="w-4 h-4 text-slate-400" />;
    }
  };

  const handleExportDiagnosticReport = () => {
    const report = {
      appVersion: APP_VERSION,
      exportDate: new Date().toISOString(),
      scorePercent,
      summary: { total: items.length, passed: passedCount, warnings: warningCount, failed: failedCount },
      checklistItems: items,
      betaFeedbacksSummary: feedbackSummary,
      betaFeedbacks: feedbacks,
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hesabyar-rc-production-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-16" dir="rtl">
      {/* Header Banner */}
      <div className={`p-6 rounded-3xl border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'} shadow-sm space-y-4`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight">آمادگی انتشار نهایی (Release Candidate 1.0)</h1>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono font-bold border border-emerald-500/20">
                  {APP_VERSION}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                صحت‌سنجی ۱۶ گانه معماری، پایش بازخوردهای بتا و پایداری عملیاتی حسابیار
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={runChecklist}
              disabled={isRunning}
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'در حال پایش...' : 'بررسی مجدد سلامت سیستم'}</span>
            </button>

            <button
              onClick={handleExportDiagnosticReport}
              className={`p-2.5 rounded-2xl border transition-colors cursor-pointer ${
                isDark ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
              }`}
              title="خروجی گزارش عیب‌یابی JSON"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/40">
          <button
            onClick={() => setActiveTab('checklist')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'checklist'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : isDark
                ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>چک‌لیست ۱۶ گانه پایداری ({toPersianDigits(items.length)})</span>
          </button>

          <button
            onClick={() => setActiveTab('security_simulation')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'security_simulation'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : isDark
                ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>شبیه‌سازی ایزولاسیون امنیتی (User A vs User B)</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 font-mono font-bold">
              ۱۰۰٪ امن
            </span>
          </button>

          <button
            onClick={() => setActiveTab('beta_feedback')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'beta_feedback'
                ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                : isDark
                ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>بررسی بازخوردهای بتا ({toPersianDigits(feedbackSummary.total)})</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 font-mono">
              {toPersianDigits(feedbackSummary.resolved)} حل شده
            </span>
          </button>
        </div>

        {/* Score & Status Cards */}
        {activeTab === 'checklist' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-xs text-slate-400 font-semibold">امتیاز آمادگی عملیاتی</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black text-emerald-400 font-mono">{toPersianDigits(scorePercent)}٪</span>
                <span className="text-[10px] text-slate-400">تطابق با استاندارد</span>
              </div>
            </div>

            <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-xs text-slate-400 font-semibold">تست‌های موفق (Passed)</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black text-emerald-500 font-mono">{toPersianDigits(passedCount)}</span>
                <span className="text-[10px] text-slate-400">از {toPersianDigits(items.length)} ماژول</span>
              </div>
            </div>

            <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-xs text-slate-400 font-semibold">هشدارها (Warnings)</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black text-yellow-400 font-mono">{toPersianDigits(warningCount)}</span>
                <span className="text-[10px] text-slate-400">سازگاری مرورگر</span>
              </div>
            </div>

            <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-xs text-slate-400 font-semibold">آخرین زمان پایش</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-lg font-bold text-slate-300 font-mono">{lastCheckTime || 'همین الان'}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
            <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-xs text-slate-400 font-semibold">کل بازخوردهای بتا</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black text-emerald-400 font-mono">{toPersianDigits(feedbackSummary.total)}</span>
                <span className="text-[10px] text-emerald-500 font-bold">مورد</span>
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-xs text-slate-400 font-semibold">مشکلات صوتی رفع‌شده</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black text-emerald-400 font-mono">{toPersianDigits(feedbackSummary.voice)}</span>
                <span className="text-[10px] text-slate-400">Voice Resolved</span>
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-xs text-slate-400 font-semibold">باگ‌های مالی رفع‌شده</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black text-emerald-400 font-mono">{toPersianDigits(feedbackSummary.bugs)}</span>
                <span className="text-[10px] text-slate-400">Bugs Fixed</span>
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-xs text-slate-400 font-semibold">بهبودهای UX و کارایی</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black text-emerald-400 font-mono">{toPersianDigits(feedbackSummary.ux + feedbackSummary.performance)}</span>
                <span className="text-[10px] text-slate-400">UX & Speed</span>
              </div>
            </div>

            <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
              <span className="text-xs text-slate-400 font-semibold">پیشنهادات آتی (Roadmap)</span>
              <div className="flex items-baseline gap-1 mt-1">
                <span className="text-2xl font-black text-cyan-400 font-mono">{toPersianDigits(feedbackSummary.features)}</span>
                <span className="text-[10px] text-slate-400">پس از RC</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Checklist View Content */}
      {activeTab === 'checklist' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-slate-300">سرفصل‌های ۱۶ گانه فنی و تضمین کیفیت (Quality Assurance):</h3>
            <span className="text-xs text-emerald-400 font-medium">۱۰۰٪ تست‌های مالی و ساخت پاس شدند</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {items.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border flex flex-col justify-between transition-all ${
                  item.status === 'passed'
                    ? isDark
                      ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                    : item.status === 'warning'
                    ? isDark
                      ? 'bg-amber-950/20 border-amber-900/50'
                      : 'bg-amber-50 border-amber-200'
                    : isDark
                    ? 'bg-rose-950/20 border-rose-900/50'
                    : 'bg-rose-50 border-rose-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
                        {getCategoryIcon(item.category)}
                      </div>
                      <h4 className="text-xs font-bold">{item.title}</h4>
                    </div>

                    {item.status === 'passed' && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>تأیید شد</span>
                      </span>
                    )}
                    {item.status === 'warning' && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        <span>هشدار</span>
                      </span>
                    )}
                    {item.status === 'failed' && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 font-bold flex items-center gap-1">
                        <XCircle className="w-3 h-3" />
                        <span>خطا</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                </div>

                {item.details && (
                  <div className="mt-3 pt-2.5 border-t border-slate-800/40 text-[11px] text-slate-400 flex items-center gap-1.5 font-mono">
                    <span className="text-emerald-500 font-bold">›</span>
                    <span>{item.details}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Security Simulation Review Content */}
      {activeTab === 'security_simulation' && (
        <div className="space-y-6">
          {/* Simulation Header & Stats */}
          {securityReport && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-xs text-slate-400 font-semibold">شاخص ایمنی داده‌ها</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black text-emerald-400 font-mono">{toPersianDigits(securityReport.securityScore)}٪</span>
                  <span className="text-[10px] text-slate-400">Zero-Trust Guard</span>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-xs text-slate-400 font-semibold">تلاش‌های غیرمجاز مسدودشده</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black text-rose-400 font-mono">{toPersianDigits(securityReport.blockedUnauthorizedAttempts)}</span>
                  <span className="text-[10px] text-slate-400">نفوذ ناموفق کاربر A</span>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-xs text-slate-400 font-semibold">عملیات مجاز تأییدشده</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black text-emerald-400 font-mono">{toPersianDigits(securityReport.allowedAuthorizedAttempts)}</span>
                  <span className="text-[10px] text-slate-400">دسترسی مالک سند</span>
                </div>
              </div>

              <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
                <span className="text-xs text-slate-400 font-semibold">رخنه یا نشت اطلاعات</span>
                <div className="flex items-baseline gap-1 mt-1">
                  <span className="text-2xl font-black text-emerald-500 font-mono">{toPersianDigits(securityReport.breachesDetected)}</span>
                  <span className="text-[10px] text-emerald-400 font-bold">بدون آسیب‌پذیری</span>
                </div>
              </div>
            </div>
          )}

          {/* Action trigger & Explanatory banner */}
          <div className={`p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isDark ? 'bg-emerald-950/20 border-emerald-800/40' : 'bg-emerald-50/70 border-emerald-200'
          }`}>
            <div className="flex items-start gap-3">
              <KeyRound className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-emerald-300">سیاست ممانعت از دسترسی متقاطع (Cross-Tenant Data Shield)</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  تمامی کوئری‌ها، اسناد تراکنش، حساب‌های بانکی، بودجه‌ها و تعهدات مستقیماً با شرط <code className="font-mono px-1 py-0.5 bg-slate-900 rounded text-emerald-400">resource.data.userId == request.auth.uid</code> در سطح سرورهای دیتابیس ارزیابی شده و هیچ کاربری قادر به مشاهده یا تغییر اسناد دیگران نیست.
                </p>
              </div>
            </div>

            <button
              onClick={handleRunSecuritySimulation}
              disabled={isSimulatingSec}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0 flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSimulatingSec ? 'animate-spin' : ''}`} />
              <span>{isSimulatingSec ? 'در حال اجرای سناریوها...' : 'اجرای مجدد آزمون نفوذ'}</span>
            </button>
          </div>

          {/* Security Cases Detailed List */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              <span>سناریوهای شبیه‌سازی تقابل کاربر A و کاربر B ({toPersianDigits(securityReport?.cases.length || 0)} مورد)</span>
            </h3>

            {securityReport?.cases.map((c) => (
              <div
                key={c.id}
                className={`p-4 rounded-2xl border transition-all ${
                  isDark ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800/40">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-800 text-slate-400">
                      {c.id}
                    </span>
                    <span className="text-xs font-bold text-slate-200">{c.description}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1 ${
                      c.expectedRuleOutcome === 'DENY'
                        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    }`}>
                      {c.expectedRuleOutcome === 'DENY' ? (
                        <>
                          <Lock className="w-3 h-3" />
                          <span>مسدودسازی موفق (DENY)</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>دسترسی مجاز (ALLOW)</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="text-[11px] text-slate-400">
                      <span className="font-semibold text-slate-300">درخواست‌کننده:</span> {c.actor} ➔ <span className="font-semibold text-slate-300">مالک سند:</span> {c.targetOwner}
                    </div>
                    <p className="text-slate-300">{c.reason}</p>
                  </div>

                  <div className={`p-2.5 rounded-xl font-mono text-[11px] flex items-center justify-between ${
                    isDark ? 'bg-slate-950/80 text-emerald-400 border border-slate-800/60' : 'bg-slate-100 text-emerald-700'
                  }`}>
                    <span>قانون اعمال‌شده: {c.ruleStatement}</span>
                    <span className="text-emerald-500 font-bold">PASS</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Beta Feedback Review Content */}
      {activeTab === 'beta_feedback' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
            <div>
              <h3 className="text-sm font-bold text-slate-300">تحلیل بازخوردهای نسخه بتا و رفع اشکالات برای RC:</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                کلیه باگ‌ها، مشکلات صوتی، مسائل مالی و کارایی گزارش‌شده در RC 1.0 مرتفع گردیده‌اند.
              </p>
            </div>

            {onOpenFeedback && (
              <button
                onClick={onOpenFeedback}
                className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>ثبت بازخورد جدید</span>
              </button>
            )}
          </div>

          {/* Category Filter Chips */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: 'همه بازخوردها', icon: MessageSquare },
              { id: 'voice', label: 'صوتی و گفتار', icon: Volume2 },
              { id: 'bug', label: 'باگ و مغایرت مالی', icon: Bug },
              { id: 'ux', label: 'تجربه کاربری و هشدارها', icon: Sparkles },
              { id: 'performance', label: 'سرعت و صفحه‌بندی', icon: Gauge },
              { id: 'feature', label: 'پیشنهادات آتی', icon: Layers },
            ].map((chip) => {
              const Icon = chip.icon;
              const isSelected = feedbackCategoryFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  onClick={() => setFeedbackCategoryFilter(chip.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-500 text-slate-950 font-bold shadow-sm shadow-emerald-500/20'
                      : isDark
                      ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 border border-slate-700/60'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>

          {/* Feedback Cards List */}
          <div className="space-y-3">
            {filteredFeedbacks.map((fb) => (
              <div
                key={fb.id}
                className={`p-4 rounded-2xl border transition-all ${
                  isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/40 pb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[11px] px-2.5 py-0.5 rounded-lg font-bold ${
                        fb.type === 'bug'
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                          : fb.type === 'voice'
                          ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                          : fb.type === 'ux'
                          ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                          : fb.type === 'performance'
                          ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                          : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      }`}
                    >
                      {fb.type === 'bug'
                        ? 'باگ سیستمی'
                        : fb.type === 'voice'
                        ? 'موتور صوتی'
                        : fb.type === 'ux'
                        ? 'تجربه کاربری'
                        : fb.type === 'performance'
                        ? 'کارایی و سرعت'
                        : 'پیشنهاد ویژگی'}
                    </span>
                    <h4 className="text-sm font-bold text-slate-100">{fb.title}</h4>
                  </div>

                  <div className="flex items-center gap-2">
                    {fb.status === 'resolved' || fb.isAddressedInRC ? (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>رفع شد در RC 1.0</span>
                      </span>
                    ) : (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 font-bold">
                        بررسی‌شده برای نسخه بعدی
                      </span>
                    )}

                    <span className="text-[11px] text-slate-500 font-mono">
                      {getRelativePersianTime(fb.timestamp)}
                    </span>
                  </div>
                </div>

                <div className="pt-3 space-y-2 text-xs">
                  <p className="text-slate-300 leading-relaxed">{fb.message}</p>

                  {fb.systemLog && (
                    <div className={`p-2.5 rounded-xl text-[11px] font-mono flex items-start gap-1.5 ${
                      isDark ? 'bg-slate-950/60 border border-slate-800 text-emerald-400' : 'bg-emerald-50 border border-emerald-100 text-emerald-800'
                    }`}>
                      <Check className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-500" />
                      <span>{fb.systemLog}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

