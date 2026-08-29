import * as XLSX from 'xlsx';
import { Transaction, TransactionType, ImportPreviewRow } from '../types';
import { storage } from '../services/storage';

export interface ParsedRawFile {
  filename: string;
  headers: string[];
  rows: Record<string, any>[];
  totalRows: number;
}

export interface ColumnMapping {
  date: string;
  amount: string;
  type: string;
  description: string;
  bankName: string;
  categoryName: string;
  personName?: string;
  project?: string;
  tags?: string;
}

/**
 * Parses an uploaded CSV or Excel file into structured headers and raw object rows
 */
export async function parseImportFile(file: File): Promise<ParsedRawFile> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) {
          throw new Error('فایل خالی یا غیرقابل خواندن است.');
        }

        const workbook = XLSX.read(data, {
          type: typeof data === 'string' ? 'string' : 'array',
          cellDates: true,
          dateNF: 'yyyy-mm-dd',
        });

        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) {
          throw new Error('هیچ برگه داده‌ای در فایل یافت نشد.');
        }

        const worksheet = workbook.Sheets[firstSheetName];
        const rawJson: any[] = XLSX.utils.sheet_to_json(worksheet, {
          header: 1,
          defval: '',
          blankrows: false,
        });

        if (!rawJson || rawJson.length < 2) {
          throw new Error('فایل باید حداقل دارای یک ردیف عنوان و یک ردیف داده باشد.');
        }

        const headerRow: string[] = rawJson[0].map((h: any) => String(h || '').trim()).filter(Boolean);
        const dataRows = rawJson.slice(1);

        const rows: Record<string, any>[] = [];
        dataRows.forEach((rowArray) => {
          if (!Array.isArray(rowArray) || rowArray.every((cell) => cell === '' || cell === undefined || cell === null)) {
            return;
          }
          const rowObj: Record<string, any> = {};
          headerRow.forEach((h, idx) => {
            rowObj[h] = rowArray[idx] !== undefined ? rowArray[idx] : '';
          });
          rows.push(rowObj);
        });

        resolve({
          filename: file.name,
          headers: headerRow,
          rows,
          totalRows: rows.length,
        });
      } catch (err: any) {
        reject(err);
      }
    };

    reader.onerror = () => reject(new Error('خطا در خواندن محتوای فایل.'));

    if (file.name.endsWith('.csv')) {
      reader.readAsText(file, 'utf-8');
    } else {
      reader.readAsArrayBuffer(file);
    }
  });
}

/**
 * Automatically infers optimal column mappings based on common Persian & English keywords
 */
export function autoDetectColumnMapping(headers: string[]): ColumnMapping {
  const findMatch = (keywords: string[]): string => {
    for (const kw of keywords) {
      const match = headers.find((h) => {
        const lower = h.toLowerCase().trim();
        return lower === kw || lower.includes(kw);
      });
      if (match) return match;
    }
    return '';
  };

  return {
    date: findMatch(['تاریخ', 'تاریخ شمسی', 'تاریخ میلادی', 'date', 'زمان', 'time']),
    amount: findMatch(['مبلغ', 'مبلغ (تومان)', 'مبلغ به تومان', 'amount', 'قیمت', 'price', 'وارده/صادره']),
    type: findMatch(['نوع', 'نوع تراکنش', 'تراکنش', 'type', 'ماهیت']),
    description: findMatch(['شرح', 'شرح تراکنش', 'توضیحات', 'بابت', 'description', 'title', 'عنوان']),
    bankName: findMatch(['حساب', 'حساب بانکی', 'بانک', 'کارت', 'bank', 'account']),
    categoryName: findMatch(['دسته‌بندی', 'دسته', 'گروه', 'سرفصل', 'category', 'cat']),
    personName: findMatch(['طرف حساب', 'شخص', 'نام شخص', 'person', 'payer', 'payee']),
    project: findMatch(['پروژه', 'پروژه‌ها', 'project', 'مرکز هزینه']),
    tags: findMatch(['تگ', 'تگ‌ها', 'برچسب', 'برچسب‌ها', 'tags']),
  };
}

/**
 * Normalizes Persian digits, removes commas, and converts text to standard numeric amount
 */
export function parseNumericAmount(val: any): number {
  if (typeof val === 'number') return Math.abs(Math.round(val));
  if (!val) return 0;

  let str = String(val)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[,،\s_]/g, '')
    .trim();

  const num = parseFloat(str);
  return isNaN(num) ? 0 : Math.abs(Math.round(num));
}

/**
 * Normalizes transaction type string to standard TransactionType
 */
export function parseTransactionType(val: any, defaultType: TransactionType = 'expense'): TransactionType {
  if (!val) return defaultType;
  const str = String(val).toLowerCase().trim();

  if (str.includes('درآمد') || str.includes('واریز') || str.includes('income') || str.includes('deposit')) {
    return 'income';
  }
  if (str.includes('انتقال') || str.includes('کارت به کارت') || str.includes('transfer') || str.includes('پایا')) {
    return 'transfer';
  }
  if (str.includes('پرداخت بدهی') || str.includes('debt_payment') || str.includes('تسویه بدهی')) {
    return 'debt_payment';
  }
  if (str.includes('دریافت طلب') || str.includes('debt_receivable') || str.includes('وصول طلب')) {
    return 'debt_receivable';
  }
  return 'expense';
}

/**
 * Generates an interactive preview of rows with real-time Duplicate Detection
 */
export function generateImportPreview(
  rows: Record<string, any>[],
  mapping: ColumnMapping,
  defaultBankName: string = 'بانک سامان'
): ImportPreviewRow[] {
  const existingBanks = storage.getBanks();
  const existingCategories = storage.getCategories();

  return rows.map((row, index) => {
    const errors: string[] = [];
    const rawAmount = mapping.amount ? row[mapping.amount] : 0;
    const amount = parseNumericAmount(rawAmount);

    if (amount <= 0) {
      errors.push('مبلغ باید بزرگتر از صفر باشد.');
    }

    const rawType = mapping.type ? row[mapping.type] : '';
    const type = parseTransactionType(rawType, 'expense');

    const rawDesc = mapping.description ? String(row[mapping.description] || '').trim() : '';
    const description = rawDesc || `تراکنش وارداتی ردیف ${index + 1}`;

    const rawBank = mapping.bankName ? String(row[mapping.bankName] || '').trim() : '';
    const matchedBank = existingBanks.find(
      (b) => b.name.toLowerCase() === rawBank.toLowerCase() || b.id === rawBank
    ) || existingBanks.find((b) => b.name.includes(rawBank)) || existingBanks[0];
    const bankName = matchedBank ? matchedBank.name : defaultBankName;
    const bankId = matchedBank ? matchedBank.id : 'bank-saman';

    const rawCategory = mapping.categoryName ? String(row[mapping.categoryName] || '').trim() : '';
    const matchedCat = existingCategories.find(
      (c) => c.name.toLowerCase() === rawCategory.toLowerCase()
    ) || existingCategories[0];
    const categoryName = matchedCat ? matchedCat.name : (rawCategory || 'سایر');
    const categoryId = matchedCat ? matchedCat.id : 'cat-other';

    let date = new Date().toISOString();
    if (mapping.date && row[mapping.date]) {
      const rawDate = row[mapping.date];
      if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
        date = rawDate.toISOString();
      } else {
        const parsedDate = new Date(rawDate);
        if (!isNaN(parsedDate.getTime())) {
          date = parsedDate.toISOString();
        }
      }
    }

    const rawTags = mapping.tags ? String(row[mapping.tags] || '') : '';
    const tags = rawTags
      .split(/[,،#]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const project = mapping.project ? String(row[mapping.project] || '').trim() : undefined;
    const personName = mapping.personName ? String(row[mapping.personName] || '').trim() : undefined;

    const transactionData: Omit<Transaction, 'id' | 'createdAt'> = {
      userId: 'usr_default',
      amount,
      currency: 'تومان',
      type,
      bankId,
      bankName,
      categoryId,
      categoryName,
      description,
      tags,
      project,
      personName,
      date,
      source: 'manual',
    };

    // Run Duplicate Check against current database
    const dupCheck = storage.checkDuplicate({
      amount,
      bankId,
      bankName,
      type,
      description,
      date,
    });

    return {
      index: index + 1,
      isValid: errors.length === 0,
      errors,
      isDuplicate: dupCheck.isDuplicate,
      duplicateReason: dupCheck.reason,
      transaction: transactionData,
    };
  });
}
