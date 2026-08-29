import React from 'react';
import { LucideIcon, Plus, Mic, ArrowUpRight } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  isVoiceAvailable?: boolean;
  onVoiceAction?: () => void;
  badge?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
  isVoiceAvailable,
  onVoiceAction,
  badge,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <div
      className={`w-full py-12 px-6 rounded-3xl border text-center flex flex-col items-center justify-center space-y-4 transition-all duration-300 ${
        isDark
          ? 'bg-slate-900/60 border-slate-800/80 hover:border-slate-700/80'
          : 'bg-white/80 border-slate-200/80 hover:border-slate-300'
      }`}
      dir="rtl"
    >
      <div className="relative">
        <div className="w-16 h-16 rounded-3xl bg-gradient-to-tr from-emerald-500/10 to-teal-500/20 text-emerald-500 flex items-center justify-center shadow-inner border border-emerald-500/20">
          <Icon className="w-8 h-8 text-emerald-500" />
        </div>
        {badge && (
          <span className="absolute -top-2 -right-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 shadow-md">
            {badge}
          </span>
        )}
      </div>

      <div className="space-y-1.5 max-w-sm">
        <h3 className="text-base font-bold text-slate-100 dark:text-white tracking-tight">{title}</h3>
        <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
        {onPrimaryAction && primaryActionLabel && (
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold shadow-md shadow-emerald-600/20 flex items-center gap-1.5 transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>{primaryActionLabel}</span>
          </button>
        )}

        {isVoiceAvailable && onVoiceAction && (
          <button
            type="button"
            onClick={onVoiceAction}
            className={`px-4 py-2 rounded-2xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
              isDark
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            <Mic className="w-3.5 h-3.5" />
            <span>ثبت با فرمان صوتی</span>
          </button>
        )}

        {onSecondaryAction && secondaryActionLabel && (
          <button
            type="button"
            onClick={onSecondaryAction}
            className={`px-3.5 py-2 rounded-2xl border text-xs font-medium transition-colors ${
              isDark
                ? 'border-slate-800 text-slate-400 hover:bg-slate-800 hover:text-white'
                : 'border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <span>{secondaryActionLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};
