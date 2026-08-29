import React, { useState } from 'react';
import { X, Check, Eye, EyeOff, ArrowUp, ArrowDown, RotateCcw, SlidersHorizontal, LayoutGrid } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { DashboardWidgetConfig } from '../types';
import { DEFAULT_DASHBOARD_WIDGETS } from '../services/storage';

interface DashboardCustomizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  configs: DashboardWidgetConfig[];
  onSave: (configs: DashboardWidgetConfig[]) => void;
}

export const DashboardCustomizationModal: React.FC<DashboardCustomizationModalProps> = ({
  isOpen,
  onClose,
  configs,
  onSave,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [localConfigs, setLocalConfigs] = useState<DashboardWidgetConfig[]>(() =>
    [...configs].sort((a, b) => a.order - b.order)
  );

  if (!isOpen) return null;

  const handleToggleWidget = (id: string) => {
    setLocalConfigs((prev) =>
      prev.map((item) => (item.id === id ? { ...item, enabled: !item.enabled } : item))
    );
  };

  const handleMoveUp = (index: number) => {
    if (index === 0) return;
    const newItems = [...localConfigs];
    const temp = newItems[index];
    newItems[index] = newItems[index - 1];
    newItems[index - 1] = temp;
    // update order
    const updated = newItems.map((item, idx) => ({ ...item, order: idx }));
    setLocalConfigs(updated);
  };

  const handleMoveDown = (index: number) => {
    if (index === localConfigs.length - 1) return;
    const newItems = [...localConfigs];
    const temp = newItems[index];
    newItems[index] = newItems[index + 1];
    newItems[index + 1] = temp;
    // update order
    const updated = newItems.map((item, idx) => ({ ...item, order: idx }));
    setLocalConfigs(updated);
  };

  const handleReset = () => {
    setLocalConfigs([...DEFAULT_DASHBOARD_WIDGETS]);
  };

  const handleSave = () => {
    onSave(localConfigs);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className={`w-full max-w-xl ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        } border rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] flex flex-col transition-colors`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between border-b ${isDark ? 'border-slate-800' : 'border-slate-200'} pb-3.5`}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                شخصی‌سازی ویجت‌های داشبورد
              </h3>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                ترتیب و نمایش بخش‌های صفحه اصلی را بر اساس نیاز خود تنظیم کنید
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-2 rounded-xl hover:bg-slate-800/40 text-slate-400 hover:text-slate-200 transition-colors`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Widgets List with Reorder Controls */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {localConfigs.map((widget, index) => (
            <div
              key={widget.id}
              className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                widget.enabled
                  ? isDark
                    ? 'bg-slate-800/40 border-slate-700/80'
                    : 'bg-slate-50 border-slate-200 shadow-sm'
                  : isDark
                  ? 'bg-slate-900/40 border-slate-800/50 opacity-60'
                  : 'bg-slate-100/60 border-slate-200 opacity-60'
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleToggleWidget(widget.id)}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                    widget.enabled
                      ? 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
                      : isDark
                      ? 'bg-slate-800 text-slate-400'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                  title={widget.enabled ? 'مخفی‌سازی ویجت' : 'نمایش ویجت'}
                >
                  {widget.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <div>
                  <span className={`text-xs sm:text-sm font-bold block ${isDark ? 'text-white' : 'text-slate-900'}`}>
                    {widget.title}
                  </span>
                  <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {widget.description}
                  </span>
                </div>
              </div>

              {/* Order Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => handleMoveUp(index)}
                  className={`p-1.5 rounded-lg border text-xs transition-colors ${
                    index === 0
                      ? 'opacity-30 cursor-not-allowed border-transparent'
                      : isDark
                      ? 'border-slate-700 hover:bg-slate-700 text-slate-300'
                      : 'border-slate-200 hover:bg-slate-200 text-slate-700'
                  }`}
                  title="انتقال به بالا"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={index === localConfigs.length - 1}
                  onClick={() => handleMoveDown(index)}
                  className={`p-1.5 rounded-lg border text-xs transition-colors ${
                    index === localConfigs.length - 1
                      ? 'opacity-30 cursor-not-allowed border-transparent'
                      : isDark
                      ? 'border-slate-700 hover:bg-slate-700 text-slate-300'
                      : 'border-slate-200 hover:bg-slate-200 text-slate-700'
                  }`}
                  title="انتقال به پایین"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Footer Actions */}
        <div className={`pt-3 border-t ${isDark ? 'border-slate-800' : 'border-slate-200'} flex items-center justify-between gap-3`}>
          <button
            type="button"
            onClick={handleReset}
            className={`py-2.5 px-3.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              isDark
                ? 'border-slate-700 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                : 'border-slate-300 text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>بازنشانی پیش‌فرض</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`py-2.5 px-4 rounded-xl ${
                isDark ? 'bg-slate-800 hover:bg-slate-700 text-slate-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              } text-xs font-semibold transition-colors`}
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="py-2.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/30 flex items-center gap-1.5 transition-all"
            >
              <Check className="w-4 h-4" />
              <span>ذخیره چیدمان</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
