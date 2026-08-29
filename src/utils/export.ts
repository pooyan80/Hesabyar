import * as XLSX from 'xlsx';
import { Transaction } from '../types';
import { getPersianDate } from './persian';

export interface ExportOptions {
  filename?: string;
  sheetName?: string;
  scope?: 'filtered' | 'all';
}

/**
 * Transforms transactions into structured rows with Persian labels and accounting-ready numeric fields
 */
export function formatTransactionsForExport(transactions: Transaction[]) {
  return transactions.map((tx, index) => {
    const { formatted: persianDate, timeFormatted } = getPersianDate(tx.date);
    const dateObj = new Date(tx.date);
    const isoDate = isNaN(dateObj.getTime()) ? tx.date : dateObj.toISOString().split('T')[0];

    return {
      'ردیف': index + 1,
      'نوع تراکنش': tx.type === 'income' ? 'درآمد / واریز' : 'هزینه / برداشت',
      'مبلغ (تومان)': tx.amount,
      'شرح تراکنش': tx.description || 'ثبت دستی',
      'حساب بانکی': tx.bankName || 'تعیین نشده',
      'دسته‌بندی': tx.categoryName || 'سایر',
      'تگ‌ها و پروژه‌ها': (tx.tags && tx.tags.length > 0) ? tx.tags.map(t => `#${t}`).join(', ') : '-',
      'تاریخ شمسی': `${persianDate} ${timeFormatted}`,
      'تاریخ میلادی': isoDate,
      'شناسه سیستم': tx.id,
    };
  });
}

/**
 * Generates and downloads a native Excel (.xlsx) file with RTL support and auto column widths
 */
export function exportToExcel(transactions: Transaction[], customFilename?: string) {
  if (!transactions || transactions.length === 0) {
    throw new Error('هیچ تراکنشی برای خروجی اکسل وجود ندارد.');
  }

  const rows = formatTransactionsForExport(transactions);
  
  // Create workbook and worksheet
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);

  // Set Right-to-Left (RTL) mode for Persian/Arabic Excel viewers
  if (!ws['!views']) {
    ws['!views'] = [{ rightToLeft: true }];
  } else {
    ws['!views'][0] = { ...ws['!views'][0], rightToLeft: true };
  }

  // Calculate appropriate column widths based on contents
  const colKeys = Object.keys(rows[0]) as (keyof typeof rows[0])[];
  const colWidths = colKeys.map((key) => {
    let maxLen = key.length * 2; // header length weight for persian
    rows.forEach((row) => {
      const val = row[key];
      const strVal = val !== undefined && val !== null ? String(val) : '';
      const len = strVal.length;
      if (len > maxLen) {
        maxLen = len;
      }
    });
    return { wch: Math.min(Math.max(maxLen + 4, 12), 45) };
  });
  ws['!cols'] = colWidths;

  XLSX.utils.book_append_sheet(wb, ws, 'دفتر تراکنش‌ها');

  // Format date for filename
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const finalFilename = customFilename || `hesabyar_transactions_${dateStr}.xlsx`;

  // Trigger download
  XLSX.writeFile(wb, finalFilename);
  return finalFilename;
}

/**
 * Generates and downloads a standard CSV file with UTF-8 BOM for perfect Persian compatibility
 */
export function exportToCSV(transactions: Transaction[], customFilename?: string) {
  if (!transactions || transactions.length === 0) {
    throw new Error('هیچ تراکنشی برای خروجی CSV وجود ندارد.');
  }

  const rows = formatTransactionsForExport(transactions);
  const headers = Object.keys(rows[0]);

  // Construct CSV string with UTF-8 BOM
  const csvLines: string[] = [];

  // Add Header
  csvLines.push(headers.map(h => `"${h.replace(/"/g, '""')}"`).join(','));

  // Add Data Rows
  rows.forEach((row) => {
    const line = headers.map((header) => {
      const val = (row as any)[header];
      if (val === null || val === undefined) return '""';
      if (typeof val === 'number') return val.toString();
      const stringVal = String(val).replace(/"/g, '""');
      return `"${stringVal}"`;
    }).join(',');
    csvLines.push(line);
  });

  // UTF-8 BOM to ensure Persian characters render correctly in Excel and other software
  const BOM = '\uFEFF';
  const csvContent = BOM + csvLines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const finalFilename = customFilename || `hesabyar_transactions_${dateStr}.csv`;

  link.setAttribute('href', url);
  link.setAttribute('download', finalFilename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return finalFilename;
}
