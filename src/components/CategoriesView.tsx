import React, { useState } from 'react';
import {
  Folder,
  Tag as TagIcon,
  Plus,
  Edit3,
  Check,
  X,
  Sparkles,
  Layers,
  ShoppingBag,
  Car,
  UtensilsCrossed,
  Receipt,
  HardHat,
  Briefcase,
  Plane,
  HeartPulse,
  Gamepad2,
  Wrench,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Category, Tag, Transaction } from '../types';
import { formatToman, formatCompactToman, toPersianDigits } from '../utils/persian';

interface CategoriesViewProps {
  categories: Category[];
  tags: Tag[];
  transactions: Transaction[];
  onSaveCategory: (cat: Category) => void;
  onSelectTagFilter?: (tagName: string) => void;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  categories,
  tags,
  transactions,
  onSaveCategory,
  onSelectTagFilter,
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [activeSubTab, setActiveSubTab] = useState<'categories' | 'tags'>('categories');
  const [isAddingCategory, setIsAddingCategory] = useState<boolean>(false);
  const [newCatName, setNewCatName] = useState<string>('');
  const [newCatColor, setNewCatColor] = useState<string>('#10b981');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const colorPalette = [
    '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#f97316', '#ef4444', '#eab308', '#64748b'
  ];

  const handleCreateCategory = () => {
    if (!newCatName.trim()) {
      setErrorMsg('لطفاً نام دسته‌بندی را وارد کنید.');
      return;
    }

    const cat: Category = {
      id: `cat-${Date.now()}`,
      name: newCatName.trim(),
      icon: 'Folder',
      color: newCatColor,
      bgLight: `${newCatColor}25`,
      type: 'expense',
    };

    onSaveCategory(cat);
    setNewCatName('');
    setIsAddingCategory(false);
    setErrorMsg(null);
  };

  // Compute category spending
  const categoryStats = categories.map((cat) => {
    const matched = transactions.filter((t) => t.categoryId === cat.id || t.categoryName === cat.name);
    const total = matched.reduce((sum, t) => sum + (t.type === 'expense' ? t.amount : 0), 0);
    return {
      ...cat,
      count: matched.length,
      total,
    };
  });

  return (
    <div className="space-y-6 pb-20 max-w-7xl mx-auto">
      {/* Top Banner */}
      <div
        className={`${
          isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
        } border rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl transition-colors`}
      >
        <div className="space-y-1">
          <h2 className={`text-xl sm:text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'} tracking-tight`}>
            دسته‌بندی‌ها، پروژه‌ها و تگ‌ها
          </h2>
          <p className={`text-xs sm:text-sm ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            ساختاردهی هوشمند مخارج جهت گزارش‌گیری دقیق و تفکیک پروژه‌ها
          </p>
        </div>

        {/* Tab Toggle */}
        <div className={`flex ${isDark ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-200'} p-1.5 rounded-2xl border`}>
          <button
            onClick={() => setActiveSubTab('categories')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeSubTab === 'categories'
                ? 'bg-emerald-600 text-white shadow-md'
                : isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            دسته‌بندی‌ها ({toPersianDigits(categories.length)})
          </button>
          <button
            onClick={() => setActiveSubTab('tags')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
              activeSubTab === 'tags'
                ? 'bg-emerald-600 text-white shadow-md'
                : isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            تگ‌ها و پروژه‌ها ({toPersianDigits(tags.length)})
          </button>
        </div>
      </div>

      {/* Content for Categories */}
      {activeSubTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className={`text-sm font-bold ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>لیست دسته‌بندی‌های استاندارد حسابیار</h3>
            <button
              onClick={() => setIsAddingCategory(true)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-600/20"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>دسته‌بندی جدید</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categoryStats.map((cat) => (
              <div
                key={cat.id}
                className={`${
                  isDark ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700' : 'bg-white border-slate-200 hover:border-slate-300 shadow-sm'
                } border rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 shadow-lg transition-all`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center font-bold"
                    style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
                  >
                    <Folder className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className={`font-bold text-sm ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{cat.name}</h4>
                    <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      {toPersianDigits(cat.count)} تراکنش
                    </span>
                  </div>
                </div>

                <div className="text-left">
                  <span className={`text-xs sm:text-sm font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'} block`}>
                    {formatCompactToman(cat.total)}
                  </span>
                  <span className={`text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>مجموع هزینه</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Content for Tags & Projects */}
      {activeSubTab === 'tags' && (
        <div className="space-y-4">
          <div className={`${isDark ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 shadow-sm'} border rounded-3xl p-6 space-y-4 shadow-xl transition-colors`}>
            <div>
              <h3 className={`text-sm font-bold ${isDark ? 'text-slate-200' : 'text-slate-800'} flex items-center gap-2`}>
                <TagIcon className="w-4 h-4 text-teal-500" />
                تگ‌ها و پروژه‌های استخراج‌شده خودکار توسط هوش مصنوعی
              </h3>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'} mt-1`}>
                وقتی می‌گویید «خرید سیمان پروژه خزرشهر»، هوش مصنوعی کلمات کلیدی نظیر #پروژه خزرشهر و #سیمان را به عنوان تگ ثبت می‌کند.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-2">
              {tags.map((t) => (
                <div
                  key={t.id}
                  className={`px-3.5 py-2 rounded-xl ${
                    isDark
                      ? 'bg-slate-800/80 border-slate-700/80 text-slate-200'
                      : 'bg-slate-100 border-slate-200 text-slate-700'
                  } border hover:border-teal-500/40 flex items-center gap-2 text-xs transition-all shadow-sm group`}
                >
                  <TagIcon className="w-3.5 h-3.5 text-teal-500" />
                  <span className={`font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>#{t.name}</span>
                  <span className={`px-1.5 py-0.5 rounded-md ${isDark ? 'bg-slate-900 text-slate-400 group-hover:text-teal-300' : 'bg-white text-slate-500 group-hover:text-teal-600'} text-[10px]`}>
                    {toPersianDigits(t.count)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {isAddingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className={`w-full max-w-md ${isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'} border rounded-3xl p-6 shadow-2xl space-y-4`}>
            <div className={`flex items-center justify-between border-b ${isDark ? 'border-slate-800' : 'border-slate-200'} pb-3`}>
              <h3 className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>افزودن دسته‌بندی جدید</h3>
              <button onClick={() => setIsAddingCategory(false)} className={`${isDark ? 'text-slate-400 hover:text-white' : 'text-slate-400 hover:text-slate-700'}`}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs sm:text-sm">
              <div>
                <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1`}>نام دسته‌بندی:</label>
                <input
                  type="text"
                  placeholder="مثلاً: ورزش و تندرستی"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className={`w-full ${
                    isDark ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  } border rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-emerald-500`}
                />
              </div>

              <div>
                <label className={`block ${isDark ? 'text-slate-400' : 'text-slate-600'} mb-1.5`}>انتخاب رنگ شناسه:</label>
                <div className="flex flex-wrap gap-2">
                  {colorPalette.map((c, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setNewCatColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-8 h-8 rounded-xl transition-all ${
                        newCatColor === c ? 'ring-2 ring-emerald-500 scale-110' : 'opacity-80 hover:opacity-100'
                      }`}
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
                  onClick={handleCreateCategory}
                  className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-600/30 transition-all"
                >
                  افزودن دسته
                </button>
                <button
                  onClick={() => setIsAddingCategory(false)}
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

