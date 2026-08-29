import React from 'react';
import { Volume2, VolumeX, Sparkles, RefreshCw, Layers, ShieldCheck, WalletCards } from 'lucide-react';
import { speechService } from '../services/speech';

interface HeaderProps {
  ttsEnabled: boolean;
  onToggleTts: () => void;
  onResetData: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenVoice: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  ttsEnabled,
  onToggleTts,
  onResetData,
  activeTab,
  setActiveTab,
  onOpenVoice,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20">
          {/* Logo & Title */}
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('dashboard')}>
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-cyan-400 p-0.5 shadow-lg shadow-emerald-500/20 flex items-center justify-center">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center text-emerald-400">
                <WalletCards className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-bold tracking-tight bg-gradient-to-r from-emerald-300 via-teal-200 to-white bg-clip-text text-transparent">
                  حسابیار
                </h1>
                <span className="text-[10px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  دستیار صوتی هوشمند
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 font-normal hidden sm:block">
                ثبت صوتی آنی هزینه‌ها با تحلیل هوش مصنوعی Gemini
              </p>
            </div>
          </div>

          {/* Navigation Links on Desktop */}
          <nav className="hidden md:flex items-center gap-1.5 bg-slate-900/80 border border-slate-800 p-1.5 rounded-2xl">
            <button
              id="nav-tab-dashboard"
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'dashboard'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              داشبورد
            </button>
            <button
              id="nav-tab-transactions"
              onClick={() => setActiveTab('transactions')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'transactions'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              تراکنش‌ها
            </button>
            <button
              id="nav-tab-smart-query"
              onClick={() => setActiveTab('smart_query')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all flex items-center gap-1.5 ${
                activeTab === 'smart_query'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Sparkles className="w-4 h-4 text-cyan-400" />
              گزارش هوشمند
            </button>
            <button
              id="nav-tab-banks"
              onClick={() => setActiveTab('banks')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'banks'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              بانک‌ها
            </button>
            <button
              id="nav-tab-categories"
              onClick={() => setActiveTab('categories')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-medium transition-all ${
                activeTab === 'categories'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              دسته‌ها و تگ‌ها
            </button>
          </nav>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Voice Narration / Sound Toggle */}
            <button
              id="btn-toggle-tts"
              onClick={onToggleTts}
              title={ttsEnabled ? 'غیرفعال‌سازی خواندن صوتی' : 'فعال‌سازی خواندن صوتی'}
              className={`p-2.5 rounded-xl border text-xs flex items-center gap-1.5 transition-all ${
                ttsEnabled
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              {ttsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden lg:inline text-xs font-medium">
                {ttsEnabled ? 'صدا روشن' : 'صدا خاموش'}
              </span>
            </button>

            {/* Reset data */}
            <button
              id="btn-reset-data"
              onClick={onResetData}
              title="بارگذاری داده‌های نمونه فارسی"
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700 transition-all text-xs"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            {/* Quick Record CTA in Header */}
            <button
              id="btn-header-voice-cta"
              onClick={onOpenVoice}
              className="px-3.5 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-emerald-600/25 hover:shadow-emerald-600/40 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2"
            >
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white"></span>
              </span>
              <span>ثبت هزینه</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
