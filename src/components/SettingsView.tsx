import React, { useState, useEffect } from 'react';
import {
  Settings,
  User,
  Building2,
  Briefcase,
  Plus,
  Trash2,
  Check,
  ShieldCheck,
  Sparkles,
  HelpCircle,
  MessageSquarePlus,
  RotateCcw,
  CheckCircle2,
  Zap,
  Info,
  Server,
  Database,
  Download,
  Upload,
  RefreshCw,
  ExternalLink,
  ChevronLeft
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { storage } from '../services/storage';
import { speechService } from '../services/speech';
import { UserProfile, UserProject, APP_VERSION } from '../types';
import { toPersianDigits } from '../utils/persian';

interface SettingsViewProps {
  onOpenOnboarding: () => void;
  onOpenFeedback: () => void;
  onOpenChecklist: () => void;
  onOpenBackup: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onOpenOnboarding,
  onOpenFeedback,
  onOpenChecklist,
  onOpenBackup,
}) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  const [profile, setProfile] = useState<UserProfile>(() => storage.getUserProfile());
  const [userName, setUserName] = useState<string>(profile.name);
  const [currency, setCurrency] = useState<'تومان' | 'ریال'>(profile.currency || 'تومان');
  const [projects, setProjects] = useState<UserProject[]>(profile.projects || []);

  const [newProjectName, setNewProjectName] = useState<string>('');
  const [newProjectDesc, setNewProjectDesc] = useState<string>('');
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);

  useEffect(() => {
    const unsub = storage.subscribe(() => {
      const p = storage.getUserProfile();
      setProfile(p);
      setProjects(p.projects || []);
    });
    return () => unsub();
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    storage.saveUserProfile({
      name: userName.trim() || 'کاربر حسابیار',
      currency,
    });
    speechService.playChime('success');
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleAddProject = () => {
    if (!newProjectName.trim()) return;
    const newProj: UserProject = {
      id: `proj-${Date.now()}`,
      name: newProjectName.trim(),
      description: newProjectDesc.trim() || undefined,
      color: '#10b981',
      createdAt: new Date().toISOString(),
    };
    storage.saveProject(newProj);
    setProjects(storage.getProjects());
    setNewProjectName('');
    setNewProjectDesc('');
    speechService.playChime('success');
  };

  const handleDeleteProject = (id: string) => {
    storage.deleteProject(id);
    setProjects(storage.getProjects());
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-16" dir="rtl">
      {/* Top Banner */}
      <div className={`p-6 rounded-3xl border ${isDark ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'} shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-slate-700 to-slate-800 text-white flex items-center justify-center shadow-md">
            <Settings className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight">تنظیمات و اطلاعات کاربری</h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-mono font-bold border border-emerald-500/20">
                {APP_VERSION}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">پیکربندی پروفایل، پروژه‌ها، امنیت داده و اعتبارسنجی عملیاتی</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenFeedback}
            className="px-4 py-2 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-400 text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>گزارش باگ و بازخورد بتا</span>
          </button>

          <button
            onClick={onOpenChecklist}
            className="px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center gap-1.5 transition-all active:scale-95"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>چک‌لیست Production</span>
          </button>
        </div>
      </div>

      {/* Grid: Profile & Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Settings Form */}
        <div className={`p-6 rounded-3xl border ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'} shadow-sm space-y-5`}>
          <div className="flex items-center gap-2.5 border-b pb-3 border-slate-800/60">
            <User className="w-5 h-5 text-emerald-400" />
            <h2 className="text-sm font-bold">پروفایل کاربری و واحد پول</h2>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">نام نمایش داده شده:</label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="نام شما..."
                className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">واحد پول پیش‌فرض:</label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setCurrency('تومان')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    currency === 'تومان'
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                      : isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-400'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  تومان (رایج)
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('ریال')}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    currency === 'ریال'
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                      : isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-400'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  ریال
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 hover:scale-[1.01] active:scale-95 transition-all"
            >
              {savedSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تنظیمات ذخیره شد</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>ذخیره تغییرات پروفایل</span>
                </>
              )}
            </button>
          </form>

          {/* Quick Tour Launcher */}
          <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'} space-y-2`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300">تور و راهنمای راه‌اندازی (Onboarding):</span>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-400 text-xs font-bold flex items-center gap-1 transition-all"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>اجرای مجدد تور</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              مشاهده مجدد گام‌های معرفی صوتی، حساب‌های بانکی و نحوه ثبت سریع تراکنش‌ها.
            </p>
          </div>
        </div>

        {/* Project Management */}
        <div className={`p-6 rounded-3xl border ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'} shadow-sm space-y-5`}>
          <div className="flex items-center gap-2.5 border-b pb-3 border-slate-800/60">
            <Briefcase className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm font-bold">مدیریت پروژه‌ها ({toPersianDigits(projects.length)})</h2>
          </div>

          {/* Projects List */}
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {projects.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">پروژه‌ای تعریف نشده است.</p>
            ) : (
              projects.map((proj) => (
                <div
                  key={proj.id}
                  className={`p-3 rounded-2xl border flex items-center justify-between ${
                    isDark ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-bold">{proj.name}</h4>
                    {proj.description && <p className="text-[11px] text-slate-400">{proj.description}</p>}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteProject(proj.id)}
                    className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Add New Project */}
          <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800/50 border-slate-700' : 'bg-slate-50 border-slate-200'} space-y-2`}>
            <span className="text-xs font-bold text-slate-300">تعریف پروژه جدید:</span>
            <input
              type="text"
              placeholder="نام پروژه (مثلاً: بازسازی مغازه)"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl border text-xs ${
                isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300'
              }`}
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="توضیح اختیاری..."
                value={newProjectDesc}
                onChange={(e) => setNewProjectDesc(e.target.value)}
                className={`flex-1 px-3 py-2 rounded-xl border text-xs ${
                  isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-white border-slate-300'
                }`}
              />
              <button
                type="button"
                onClick={handleAddProject}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center gap-1 shadow-md transition-all shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>افزودن</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* App Versioning & Release Notes Card */}
      <div className={`p-6 rounded-3xl border ${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'} shadow-sm space-y-4`}>
        <div className="flex items-center justify-between border-b pb-3 border-slate-800/60">
          <div className="flex items-center gap-2.5">
            <Info className="w-5 h-5 text-cyan-400" />
            <h2 className="text-sm font-bold">مشخصات نسخه بتا (Release Notes & Versioning)</h2>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-400">{APP_VERSION}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
            <span className="text-slate-400 block mb-1">وضعیت انتشار:</span>
            <span className="font-bold text-emerald-400">Beta Launch (آماده کاربری واقعی)</span>
          </div>

          <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
            <span className="text-slate-400 block mb-1">موتور هوش مصنوعی:</span>
            <span className="font-bold text-cyan-400">Gemini 2.5 Flash + Web Speech API</span>
          </div>

          <div className={`p-3.5 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
            <span className="text-slate-400 block mb-1">پایگاه داده و امنیت:</span>
            <span className="font-bold text-purple-400">Firestore Cloud + Caching + Rules</span>
          </div>
        </div>

        <div className={`p-4 rounded-2xl border text-xs leading-relaxed flex items-start gap-2.5 ${isDark ? 'bg-emerald-950/20 border-emerald-900/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            <strong>تعهد حریم خصوصی:</strong> کلیه پردازش‌های محاسباتی و داده‌های مالی شما به صورت اختصاصی ذخیره می‌گردند. سیستم بازخورد بتا فاقد هرگونه فیلد حساس مالی است و کاملاً ایزوله می‌باشد.
          </p>
        </div>
      </div>
    </div>
  );
};
