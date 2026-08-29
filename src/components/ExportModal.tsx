import React, { useState, useRef } from 'react';
import {
  X,
  FileSpreadsheet,
  FileText,
  Download,
  Upload,
  CheckCircle2,
  Filter,
  Layers,
  Calendar,
  DollarSign,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  Database,
  ArrowRight,
  Sparkles,
  FileCheck,
  Check,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { Transaction, ImportPreviewRow, SystemBackupData } from '../types';
import { formatToman, toPersianDigits, getPersianDate } from '../utils/persian';
import { exportToExcel, exportToCSV } from '../utils/export';
import { storage } from '../services/storage';
import {
  parseImportFile,
  autoDetectColumnMapping,
  generateImportPreview,
  ColumnMapping,
  ParsedRawFile,
} from '../utils/import';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  filteredTransactions: Transaction[];
  allTransactions: Transaction[];
  initialTab?: 'export' | 'backup' | 'import';
}

export const ExportModal: React.FC<ExportModalProps> = ({
  isOpen,
  onClose,
  filteredTransactions,
  allTransactions,
  initialTab = 'export',
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [activeTab, setActiveTab] = useState<'export' | 'backup' | 'import'>(initialTab);

  // Tab 1: Export states
  const [format, setFormat] = useState<'xlsx' | 'csv'>('xlsx');
  const [scope, setScope] = useState<'filtered' | 'all'>('filtered');
  const [customName, setCustomName] = useState<string>('');
  const [isExportSuccess, setIsExportSuccess] = useState<boolean>(false);
  const [exportedFilename, setExportedFilename] = useState<string>('');
  const [exportError, setExportError] = useState<string>('');

  // Tab 2: Backup & Restore states
  const [backupSuccessMsg, setBackupSuccessMsg] = useState<string>('');
  const [backupErrorMsg, setBackupErrorMsg] = useState<string>('');
  const [isRestoring, setIsRestoring] = useState<boolean>(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  // Tab 3: Import states
  const [parsedFile, setParsedFile] = useState<ParsedRawFile | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping | null>(null);
  const [previewRows, setPreviewRows] = useState<ImportPreviewRow[]>([]);
  const [importError, setImportError] = useState<string>('');
  const [importSuccessMsg, setImportSuccessMsg] = useState<string>('');
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const targetList = scope === 'filtered' ? filteredTransactions : allTransactions;
  const isFilteredDifferent = filteredTransactions.length !== allTransactions.length;

  const totalExpense = targetList
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalIncome = targetList
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  // 1. Export Handler
  const handleExport = () => {
    try {
      setExportError('');
      if (targetList.length === 0) {
        setExportError('هیچ تراکنشی در این محدوده برای خروجی گرفتن وجود ندارد.');
        return;
      }

      const { year, month, day } = getPersianDate(new Date());
      const defaultPrefix = `hesabyar_${scope === 'filtered' ? 'filtered_' : ''}${year}_${String(month).padStart(2, '0')}_${String(day).padStart(2, '0')}`;
      const baseName = customName.trim() || defaultPrefix;
      const finalName = baseName.endsWith(`.${format}`) ? baseName : `${baseName}.${format}`;

      let downloaded = '';
      if (format === 'xlsx') {
        downloaded = exportToExcel(targetList, finalName);
      } else {
        downloaded = exportToCSV(targetList, finalName);
      }

      setExportedFilename(downloaded);
      setIsExportSuccess(true);
      setTimeout(() => {
        setIsExportSuccess(false);
      }, 4000);
    } catch (err: any) {
      setExportError(err.message || 'خطا در تولید فایل خروجی');
    }
  };

  // 2. Full System Backup Download
  const handleDownloadFullBackup = () => {
    try {
      setBackupErrorMsg('');
      const backupData = storage.generateFullBackup();
      const jsonStr = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      link.href = url;
      link.setAttribute('download', `hesabyar_backup_full_${dateStr}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setBackupSuccessMsg('فایل پشتیبان کامل با موفقیت دانلود شد.');
      setTimeout(() => setBackupSuccessMsg(''), 4000);
    } catch (err: any) {
      setBackupErrorMsg('خطا در ایجاد فایل پشتیبان: ' + err.message);
    }
  };

  // 2. Full System Backup Restore
  const handleRestoreFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsRestoring(true);
      setBackupErrorMsg('');
      const text = await file.text();
      const parsed = JSON.parse(text) as SystemBackupData;

      if (!parsed.transactions || !parsed.banks) {
        throw new Error('فایل انتخاب شده ساختار استاندارد پشتیبان حسابیار را ندارد.');
      }

      const res = await storage.restoreFromBackup(parsed);
      if (res.success) {
        setBackupSuccessMsg(res.message);
      } else {
        setBackupErrorMsg(res.message);
      }
    } catch (err: any) {
      setBackupErrorMsg('خطا در بازیابی: ' + err.message);
    } finally {
      setIsRestoring(false);
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  // 3. Smart Import File Handler
  const handleImportFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setImportError('');
      setImportSuccessMsg('');
      const parsed = await parseImportFile(file);
      setParsedFile(parsed);

      const detected = autoDetectColumnMapping(parsed.headers);
      setMapping(detected);

      const preview = generateImportPreview(parsed.rows, detected);
      setPreviewRows(preview);
    } catch (err: any) {
      setImportError('خطا در تحلیل فایل: ' + err.message);
    }
  };

  const handleUpdateMapping = (field: keyof ColumnMapping, value: string) => {
    if (!mapping || !parsedFile) return;
    const newMapping = { ...mapping, [field]: value };
    setMapping(newMapping);
    const updatedPreview = generateImportPreview(parsedFile.rows, newMapping);
    setPreviewRows(updatedPreview);
  };

  const handleExecuteImport = async () => {
    if (previewRows.length === 0) return;

    try {
      setIsImporting(true);
      setImportError('');
      const validRows = previewRows.filter((r) => r.isValid).map((r) => r.transaction);

      if (validRows.length === 0) {
        setImportError('هیچ ردیف معتبری برای ورود وجود ندارد.');
        return;
      }

      const result = await storage.importTransactions(validRows);
      setImportSuccessMsg(
        `تعداد ${toPersianDigits(result.importedCount)} تراکنش با موفقیت به سیستم اضافه شد (${toPersianDigits(result.duplicateCount)} مورد تکراری نادیده گرفته شد).`
      );
      setParsedFile(null);
      setPreviewRows([]);
      setMapping(null);
    } catch (err: any) {
      setImportError('خطا در ورود اطلاعات: ' + err.message);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
      <div
        className={`w-full max-w-2xl ${
          isDark ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'
        } border rounded-3xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto transition-colors`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between border-b ${isDark ? 'border-slate-800' : 'border-slate-200'} pb-4`}>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className={`font-bold text-base ${isDark ? 'text-white' : 'text-slate-900'}`}>
                مدیریت داده‌ها، خروجی و پشتیبان‌گیری
              </h3>
              <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                پشتیبان‌گیری کامل، ورود هوشمند فایل و استخراج گزارشات مالی
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-2 rounded-xl ${
              isDark ? 'hover:bg-slate-800 text-slate-400' : 'hover:bg-slate-100 text-slate-500'
            } transition-colors`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className={`flex p-1 rounded-2xl ${isDark ? 'bg-slate-800/60' : 'bg-slate-100'} border ${isDark ? 'border-slate-700/50' : 'border-slate-200'}`}>
          {[
            { id: 'export', label: 'استخراج اکسل و CSV', icon: FileSpreadsheet },
            { id: 'backup', label: 'پشتیبان‌گیری کامل و بازیابی', icon: Database },
            { id: 'import', label: 'ورود اطلاعات از فایل', icon: Upload },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-md'
                    : isDark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ================= TAB 1: EXPORT EXCEL / CSV ================= */}
        {activeTab === 'export' && (
          <div className="space-y-4">
            {/* Scope Selection */}
            <div>
              <label className={`block text-xs font-semibold mb-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                محدوده داده‌های خروجی
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setScope('filtered')}
                  className={`p-3 rounded-2xl border text-right transition-all ${
                    scope === 'filtered'
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400 ring-1 ring-indigo-500'
                      : isDark
                      ? 'border-slate-800 bg-slate-800/40 text-slate-400 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs">
                    <Filter className="w-4 h-4" />
                    <span>تراکنش‌های فیلتر شده فعلی</span>
                  </div>
                  <p className="text-[11px] opacity-75 mt-1">
                    {toPersianDigits(filteredTransactions.length)} تراکنش انتخابی
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`p-3 rounded-2xl border text-right transition-all ${
                    scope === 'all'
                      ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400 ring-1 ring-indigo-500'
                      : isDark
                      ? 'border-slate-800 bg-slate-800/40 text-slate-400 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs">
                    <Layers className="w-4 h-4" />
                    <span>تمام تراکنش‌های ثبت شده</span>
                  </div>
                  <p className="text-[11px] opacity-75 mt-1">
                    کل سوابق ({toPersianDigits(allTransactions.length)} تراکنش)
                  </p>
                </button>
              </div>
            </div>

            {/* Format Selection */}
            <div>
              <label className={`block text-xs font-semibold mb-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                فرمت فایل
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setFormat('xlsx')}
                  className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                    format === 'xlsx'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-500 ring-1 ring-emerald-500'
                      : isDark
                      ? 'border-slate-800 bg-slate-800/40 text-slate-400 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs">
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>اکسل استاندارد (XLSX)</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono">
                    .xlsx
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFormat('csv')}
                  className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                    format === 'csv'
                      ? 'border-cyan-500 bg-cyan-500/10 text-cyan-500 ring-1 ring-cyan-500'
                      : isDark
                      ? 'border-slate-800 bg-slate-800/40 text-slate-400 hover:bg-slate-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold text-xs">
                    <FileText className="w-4 h-4" />
                    <span>فایل متنی جدول (CSV)</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 font-mono">
                    .csv
                  </span>
                </button>
              </div>
            </div>

            {/* Custom Filename */}
            <div>
              <label className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                نام فایل خروجی (اختیاری)
              </label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="مثلاً: گزارش_هزینه‌های_پروژه"
                className={`w-full py-2.5 px-4 rounded-2xl border text-xs font-medium transition-colors ${
                  isDark
                    ? 'bg-slate-800/60 border-slate-700 text-white placeholder-slate-500 focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 focus:border-indigo-500'
                } focus:outline-none`}
              />
            </div>

            {/* Preview Box */}
            <div className={`p-4 rounded-2xl ${isDark ? 'bg-slate-800/40 border-slate-800' : 'bg-slate-50 border-slate-200'} border space-y-2`}>
              <div className="flex items-center justify-between text-xs">
                <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>تعداد ردیف‌های خروجی:</span>
                <span className="font-bold">{toPersianDigits(targetList.length)} ردیف</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>مجموع هزینه‌ها:</span>
                <span className="font-bold text-rose-500">{formatToman(totalExpense)}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>مجموع درآمدها:</span>
                <span className="font-bold text-emerald-500">{formatToman(totalIncome)}</span>
              </div>
            </div>

            {/* Error or Success */}
            {exportError && (
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{exportError}</span>
              </div>
            )}

            {isExportSuccess && (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>فایل {exportedFilename} با موفقیت دانلود شد.</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleExport}
              className="w-full py-3 rounded-2xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>دانلود فایل گزارش ({format.toUpperCase()})</span>
            </button>
          </div>
        )}

        {/* ================= TAB 2: FULL SYSTEM BACKUP & RESTORE ================= */}
        {activeTab === 'backup' && (
          <div className="space-y-5">
            <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-800' : 'bg-slate-50 border-slate-200'} space-y-3`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-xs">پشتیبان‌گیری کامل از پایگاه داده (JSON)</h4>
                  <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    شامل کلیه تراکنش‌ها، حساب‌های بانکی، بدهی‌ها، بودجه‌ها، دسته‌ها، برچسب‌ها و لاگ‌های حسابرسی
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDownloadFullBackup}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md transition-colors flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" />
                <span>دانلود فایل پشتیبان کامل سیستم (JSON)</span>
              </button>
            </div>

            <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-800' : 'bg-slate-50 border-slate-200'} space-y-3`}>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <Upload className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-xs">بازیابی اطلاعات از فایل پشتیبان</h4>
                  <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    فایل پشتیبان JSON را انتخاب کنید تا وضعیت سیستم دقیقاً به همان نقطه بازیابی شود
                  </p>
                </div>
              </div>

              <input
                ref={backupInputRef}
                type="file"
                accept=".json"
                onChange={handleRestoreFileSelected}
                className="hidden"
                id="restore-file-input"
              />

              <button
                type="button"
                disabled={isRestoring}
                onClick={() => backupInputRef.current?.click()}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold border border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors flex items-center justify-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${isRestoring ? 'animate-spin' : ''}`} />
                <span>{isRestoring ? 'در حال بازیابی اطلاعات...' : 'انتخاب و بازیابی فایل پشتیبان (JSON)'}</span>
              </button>
            </div>

            {backupErrorMsg && (
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{backupErrorMsg}</span>
              </div>
            )}

            {backupSuccessMsg && (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{backupSuccessMsg}</span>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: SMART FILE IMPORT ================= */}
        {activeTab === 'import' && (
          <div className="space-y-4">
            {!parsedFile ? (
              <div className="space-y-3">
                <input
                  ref={importInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleImportFileSelected}
                  className="hidden"
                  id="import-file-input"
                />

                <div
                  onClick={() => importInputRef.current?.click()}
                  className={`border-2 border-dashed ${
                    isDark ? 'border-slate-700 hover:border-indigo-500 bg-slate-800/30' : 'border-slate-300 hover:border-indigo-500 bg-slate-50'
                  } rounded-3xl p-8 text-center cursor-pointer transition-all space-y-3`}
                >
                  <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center mx-auto">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-bold text-sm">کلیک برای انتخاب یا کشیدن فایل اکسل/CSV</p>
                    <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      پشتیبانی از فرمت‌های XLSX، XLS و CSV با نگاشت خودکار ستون‌ها و تشخیص هوشمند موارد تکراری
                    </p>
                  </div>
                  <span className="inline-block px-3 py-1 rounded-full text-[11px] font-medium bg-indigo-500/10 text-indigo-400">
                    تبدیل خودکار ارقام فارسی و جداکننده‌ها
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {/* File info bar */}
                <div className={`flex items-center justify-between p-3 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div className="flex items-center gap-2">
                    <FileCheck className="w-4 h-4 text-emerald-500" />
                    <span className="text-xs font-bold">{parsedFile.filename}</span>
                    <span className="text-[11px] text-slate-400">({toPersianDigits(parsedFile.totalRows)} ردیف)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setParsedFile(null);
                      setPreviewRows([]);
                    }}
                    className="text-xs text-rose-500 hover:underline"
                  >
                    تغییر فایل
                  </button>
                </div>

                {/* Column Mapping Configurator */}
                {mapping && (
                  <div className={`p-4 rounded-2xl border ${isDark ? 'bg-slate-800/40 border-slate-800' : 'bg-slate-50 border-slate-200'} space-y-3`}>
                    <h4 className="font-bold text-xs flex items-center gap-1.5 text-indigo-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>نگاشت هوشمند ستون‌ها (تطبیق خودکار فیلدها)</span>
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {[
                        { key: 'amount', label: 'ستون مبلغ *' },
                        { key: 'description', label: 'ستون شرح/عنوان *' },
                        { key: 'bankName', label: 'ستون بانک' },
                        { key: 'categoryName', label: 'ستون دسته‌بندی' },
                        { key: 'date', label: 'ستون تاریخ' },
                        { key: 'type', label: 'ستون نوع تراکنش' },
                      ].map((col) => (
                        <div key={col.key}>
                          <label className="block text-[11px] font-medium text-slate-400 mb-1">{col.label}</label>
                          <select
                            value={(mapping as any)[col.key] || ''}
                            onChange={(e) => handleUpdateMapping(col.key as any, e.target.value)}
                            className={`w-full py-1.5 px-2.5 rounded-xl border text-xs transition-colors ${
                              isDark
                                ? 'bg-slate-900 border-slate-700 text-slate-200'
                                : 'bg-white border-slate-300 text-slate-800'
                            } focus:outline-none`}
                          >
                            <option value="">(عدم تطبیق / پیش‌فرض)</option>
                            {parsedFile.headers.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Preview Table */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>پیش‌نمایش ردیف‌ها ({toPersianDigits(previewRows.length)})</span>
                    <span className="text-emerald-500 text-[11px]">
                      {toPersianDigits(previewRows.filter((r) => r.isValid && !r.isDuplicate).length)} آماده ورود
                    </span>
                  </div>

                  <div className={`max-h-48 overflow-y-auto rounded-2xl border ${isDark ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-white'}`}>
                    <table className="w-full text-right text-xs">
                      <thead className={`sticky top-0 ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
                        <tr>
                          <th className="p-2.5">ردیف</th>
                          <th className="p-2.5">شرح</th>
                          <th className="p-2.5">مبلغ</th>
                          <th className="p-2.5">بانک</th>
                          <th className="p-2.5">وضعیت بررسی</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/30">
                        {previewRows.slice(0, 15).map((row) => (
                          <tr key={row.index} className={row.isDuplicate ? 'bg-amber-500/10' : !row.isValid ? 'bg-rose-500/10' : ''}>
                            <td className="p-2 font-mono text-[11px]">{toPersianDigits(row.index)}</td>
                            <td className="p-2 truncate max-w-[140px]">{row.transaction.description}</td>
                            <td className="p-2 font-bold">{toPersianDigits(row.transaction.amount.toLocaleString())} ت</td>
                            <td className="p-2 text-slate-400">{row.transaction.bankName}</td>
                            <td className="p-2">
                              {row.isDuplicate ? (
                                <span className="inline-flex items-center gap-1 text-[10px] text-amber-500 font-bold bg-amber-500/20 px-2 py-0.5 rounded-full">
                                  <AlertTriangle className="w-3 h-3" />
                                  احتمال تکراری
                                </span>
                              ) : row.isValid ? (
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-500 font-bold bg-emerald-500/20 px-2 py-0.5 rounded-full">
                                  <Check className="w-3 h-3" />
                                  معتبر
                                </span>
                              ) : (
                                <span className="text-[10px] text-rose-500 font-bold">{row.errors[0]}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Import Execution Button */}
                <button
                  type="button"
                  disabled={isImporting || previewRows.length === 0}
                  onClick={handleExecuteImport}
                  className="w-full py-3 rounded-2xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/25 transition-all flex items-center justify-center gap-2"
                >
                  <Upload className={`w-4 h-4 ${isImporting ? 'animate-spin' : ''}`} />
                  <span>{isImporting ? 'در حال ثبت اطلاعات...' : `تایید و ورود ${toPersianDigits(previewRows.filter((r) => r.isValid).length)} تراکنش به حساب‌ها`}</span>
                </button>
              </div>
            )}

            {importError && (
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {importSuccessMsg && (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{importSuccessMsg}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
