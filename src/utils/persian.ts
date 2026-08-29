/**
 * Persian language and number utilities for Hesabyar
 */

// Convert English digits to Persian digits
export function toPersianDigits(num: number | string | undefined | null): string {
  if (num === undefined || num === null) return '';
  const farsiDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return num
    .toString()
    .replace(/\d/g, (x) => farsiDigits[parseInt(x, 10)]);
}

// Convert Persian and Arabic digits to English digits
export function toEnglishDigits(str: string): string {
  if (!str) return '';
  const persianDigits = [/۰/g, /۱/g, /۲/g, /۳/g, /۴/g, /۵/g, /۶/g, /۷/g, /۸/g, /۹/g];
  const arabicDigits = [/٠/g, /١/g, /٢/g, /٣/g, /٤/g, /٥/g, /٦/g, /٧/g, /٨/g, /٩/g];
  let res = str;
  for (let i = 0; i < 10; i++) {
    res = res.replace(persianDigits[i], i.toString()).replace(arabicDigits[i], i.toString());
  }
  return res;
}

// Format currency with Persian numbers and commas
export function formatToman(amount: number | string | undefined | null, includeUnit: boolean = true): string {
  if (amount === undefined || amount === null) return '۰' + (includeUnit ? ' تومان' : '');
  const num = typeof amount === 'string' ? parseFloat(toEnglishDigits(amount)) || 0 : amount;
  const formatted = num.toLocaleString('en-US');
  const persian = toPersianDigits(formatted);
  return includeUnit ? `${persian} تومان` : persian;
}

// Format numbers into simplified human-readable Persian (e.g. ۱.۲ م تومان or ۵۰۰ هـ تومان)
export function formatCompactToman(amount: number): string {
  if (amount >= 1_000_000_000) {
    const b = (amount / 1_000_000_000).toFixed(1);
    return `${toPersianDigits(b.replace('.0', ''))} میلیارد تومان`;
  }
  if (amount >= 1_000_000) {
    const m = (amount / 1_000_000).toFixed(1);
    return `${toPersianDigits(m.replace('.0', ''))} میلیون تومان`;
  }
  if (amount >= 1_000) {
    const k = (amount / 1_000).toFixed(0);
    return `${toPersianDigits(k)} هزار تومان`;
  }
  return `${toPersianDigits(amount)} تومان`;
}

// Jalali Date calculation
export function getPersianDate(dateInput: string | Date = new Date()): {
  year: number;
  month: number;
  day: number;
  monthName: string;
  dayName: string;
  formatted: string;
  timeFormatted: string;
} {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  
  // Format to Jalali via Intl
  try {
    const formatter = new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
    });
    
    const parts = formatter.formatToParts(d);
    let year = 1403;
    let month = 1;
    let day = 1;
    let monthName = '';
    let dayName = '';
    let hour = '00';
    let minute = '00';

    const monthNames = [
      'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
      'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
    ];

    parts.forEach((p) => {
      if (p.type === 'year') year = parseInt(toEnglishDigits(p.value), 10);
      if (p.type === 'month') {
        month = parseInt(toEnglishDigits(p.value), 10);
        monthName = monthNames[month - 1] || p.value;
      }
      if (p.type === 'day') day = parseInt(toEnglishDigits(p.value), 10);
      if (p.type === 'weekday') dayName = p.value;
      if (p.type === 'hour') hour = p.value;
      if (p.type === 'minute') minute = p.value;
    });

    return {
      year,
      month,
      day,
      monthName,
      dayName,
      formatted: `${toPersianDigits(day)} ${monthName} ${toPersianDigits(year)}`,
      timeFormatted: `${toPersianDigits(hour)}:${toPersianDigits(minute)}`,
    };
  } catch (e) {
    return {
      year: 1403,
      month: 6,
      day: 7,
      monthName: 'شهریور',
      dayName: 'امروز',
      formatted: 'امروز',
      timeFormatted: '۱۲:۰۰',
    };
  }
}

// Relative Persian time (امروز، دیروز، ۲ روز پیش، etc.)
export function getRelativePersianTime(dateInput: string | Date): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    if (diffHours === 0) {
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins <= 1) return 'هم‌اکنون';
      return `${toPersianDigits(diffMins)} دقیقه پیش`;
    }
    return `امروز - ${toPersianDigits(diffHours)} ساعت پیش`;
  }
  if (diffDays === 1) return 'دیروز';
  if (diffDays < 7) return `${toPersianDigits(diffDays)} روز پیش`;
  if (diffDays < 30) return `${toPersianDigits(Math.floor(diffDays / 7))} هفته پیش`;
  
  const { formatted } = getPersianDate(d);
  return formatted;
}
