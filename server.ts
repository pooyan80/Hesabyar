import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// In-Memory Rate Limiting Guard
interface RateLimitBucket {
  count: number;
  resetTime: number;
}
const rateLimitMap = new Map<string, RateLimitBucket>();

function checkRateLimit(ip: string, maxRequests: number, windowMs: number = 60000): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const bucket = rateLimitMap.get(ip);

  if (!bucket || now > bucket.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
    return { allowed: true };
  }

  if (bucket.count >= maxRequests) {
    const retryAfter = Math.ceil((bucket.resetTime - now) / 1000);
    return { allowed: false, retryAfter };
  }

  bucket.count += 1;
  return { allowed: true };
}

// Clean up stale rate limit entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of rateLimitMap.entries()) {
    if (now > bucket.resetTime) {
      rateLimitMap.delete(key);
    }
  }
}, 300000);

// Initialize Gemini Client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// API Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", app: "Hesabyar (حسابیار)", version: "1.0.0-stable", timestamp: new Date().toISOString() });
});

// 1. Universal Voice Accounting & Command Parser with Gemini
app.post("/api/gemini/parse-expense-voice", async (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || "global";
    const rateCheck = checkRateLimit(`voice_${clientIp}`, 40, 60000); // 40 requests per minute
    if (!rateCheck.allowed) {
      return res.status(429).json({
        error: `محدودیت درخواست‌های صوتی: لطفاً پس از ${rateCheck.retryAfter} ثانیه مجدداً تلاش کنید.`,
      });
    }

    const {
      userInput,
      conversationHistory = [],
      currentDraft = {},
      availableBanks = [],
      availableCategories = [],
      existingTags = [],
      existingDebts = [],
      currentState = 'ASK_AMOUNT',
    } = req.body;

    if (!userInput && (!conversationHistory || conversationHistory.length === 0)) {
      return res.status(400).json({ error: "متن صوتی یا ورودی کاربر ارسال نشده است." });
    }

    if (userInput && typeof userInput === "string" && userInput.length > 2000) {
      return res.status(400).json({ error: "طول ورودی صوتی فراتر از سقف مجاز است." });
    }

    const banksList = availableBanks.map((b: any) => b.name).join("، ");
    const categoriesList = availableCategories.map((c: any) => c.name).join("، ");
    const tagsList = existingTags.map((t: any) => t.name || t).join("، ");
    const debtsList = existingDebts.map((d: any) => `${d.personName} (${d.type === 'payable' ? 'بدهی' : 'طلب'} ${d.remainingAmount?.toLocaleString('fa-IR')} ت)`).join("، ");

    const systemInstruction = `
شما مغز متفکر هوش مصنوعی دستیار صوتی مالی فارسی «حسابیار» (Personal Finance Management) هستید.
وظیفه شما استخراج، تحلیل و ساختاردهی دقیق اطلاعات مالی و مدیریت گام‌به‌گام انواع عملیات مالی از گفتار طبیعی فارسی است.

انواع عملیات پشتیبانی شده (intentType):
1. expense (هزینه): خرید، پرداخت، بنزین، مصالح، غذا و...
   - مثال: «یک میلیون و دویست از سامان بابت سیمان خزرشهر»
   - فیلدهای لازم: amount, bankName, description

2. income (درآمد): دریافت پول، حقوق، واریز وجه، درآمد پروژه و...
   - مثال: «پنجاه میلیون تومان از پروژه خزرشهر دریافت کردم.» یا «واریز حقوق به حساب سامان»
   - فیلدهای لازم: amount, bankName (بانک مقصد واریز), description
   - اگر بانک گفته نشده، بپرسید: «این مبلغ به کدام بانک واریز شد؟»

3. transfer (انتقال بین حساب‌ها): جابجایی پول بین دو بانک کاربر
   - مثال: «ده میلیون تومان از سامان به ملت منتقل کردم.»
   - فیلدهای لازم: amount, bankName (بانک مبدا), toBankName (بانک مقصد)
   - اگر یکی از بانک‌ها مشخص نیست، بپرسید: «از کدام بانک به کدام بانک منتقل شد؟»

4. debt_create (ثبت بدهی یا طلب جدید):
   - بدهی: «ده میلیون تومان به علی بدهکارم.» -> debtType="payable", personName="علی", amount=10000000
   - طلب: «پنج میلیون تومان از رضا طلب دارم.» -> debtType="receivable", personName="رضا", amount=5000000

5. debt_payment (پرداخت یا تسویه بدهی):
   - مثال: «سه میلیون از بدهی علی رو پرداخت کردم.»
   - فیلدهای لازم: amount, personName="علی", bankName (بانکی که از آن پرداخت شد)
   - اگر بانک مشخص نیست، بپرسید: «از کدام بانک پرداخت کردی؟»

6. budget_create (تعریف بودجه):
   - مثال: «برای خوراک این ماه ده میلیون بودجه بگذار.»
   - فیلدهای لازم: amount=10000000, categoryName="خوراک", budgetPeriod="monthly"

7. balance_set (تنظیم موجودی اولیه بانک):
   - مثال: «موجودی اولیه حساب سامان ۳۰ میلیون تومان بوده.»
   - فیلدهای لازم: amount=30000000, bankName="بانک سامان"

قوانین تبدیل مبالغ و اصطلاحات محاوره‌ای زبان فارسی:
- کلیه مبالغ باید با دقت کامل به عدد صحیح در واحد «تومان» (Toman) تبدیل شوند:
  * «پونصد تومن» یا «۵۰۰ تومن»: در اصطلاح خرید روزمره ۵۰۰,۰۰۰ تومان (۵۰۰ هزار تومان).
  * «دو و نیم میلیون» / «دو و ۵۰۰»: ۲,۵۰۰,۰۰۰ تومان
  * «یه میلیون و سیصد» / «یک و سیصد»: ۱,۳۰۰,۰۰۰ تومان
  * «ده تومن»: در خریدهای خرد ۱۰,۰۰۰ تومان، در معاملات بزرگ ۱۰,۰۰۰,۰۰۰ تومان. در صورت ابهام isAmbiguous=true بگذارید.
  * «سه و چارصد»: ۳,۴۰۰,۰۰۰ تومان
  * «پونصد هزار تومن»: ۵۰۰,۰۰۰ تومان
  * «دو میلیارد و پانصد میلیون»: ۲,۵۰۰,۰۰۰,۰۰۰ تومان
  * «ده میلیون ریال»: ۱,۰۰۰,۰۰۰ تومان (تبدیل به تومان)

نام‌های مستعار و عامیانه بانک‌ها در ایران:
- «بلو» یا «بلوبانک» -> بلوبانک (یا بانک سامان)
- «رسالت» -> بانک قرض‌الحسنه رسالت
- «مهر» یا «مهر ایران» -> بانک مهر ایران
- «ملی»، «ملت»، «صادرات»، «تجارت»، «سپه»، «سامان»، «پاسارگاد»، «آینده»، «پارسیان»، «کشاورزی»، «مسکن»، «شهر»، «کارآفرین»، «سینا»، «دی»، «گردشگری»، «رفاه»

قوانین تشخیص ابهام (isAmbiguous):
- اگر مبلغ مبهم است یا شک وجود دارد (مثلاً فقط گفته شده «ده تومن» یا ارقام نامفهوم):
  * فیلد isAmbiguous را true قرار دهید.
  * در ambiguityReason دلیل ابهام را بنویسید.
  * در nextAssistantPrompt یا confirmationPrompt از کاربر بخواهید مبلغ دقیق را تأیید کند.
- هیچ مبلغ مبهمی نباید بدون تأیید نهایی کاربر ثبت شود.

بانک‌های موجود کاربر: [${banksList}]
دسته‌بندی‌های موجود: [${categoriesList}]
تگ‌های موجود: [${tagsList}]
بدهی‌های ثبت شده: [${debtsList}]

تشخیص قصد کاربر (userIntent):
- اگر در مرحله تأیید است و گفت «بله»، «تأیید»، «ثبت کن»، «درسته»، «اوکی»، «اره»، «آره»، «حله»، «بزن» -> userIntent="confirm"
- اگر گفت «نه»، «اشتباهه»، «کنسل»، «لغو»، «نکن»، «غلطه» -> userIntent="reject"
- اگر در حال اصلاح یا بیان اطلاعات است -> userIntent="provide_info"
`;

    const prompt = `
وضعیت جاری Voice Flow: ${currentState}
ورودی اخیر کاربر: "${userInput}"
پیش‌نویس قبلی تراکنش: ${JSON.stringify(currentDraft)}
تاریخچه مکالمات اخیر: ${JSON.stringify(conversationHistory.slice(-4))}

لطفاً اطلاعات را استخراج کرده و ساختار JSON دقیق زیر را برگردانید:
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.7-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intentType: {
              type: Type.STRING,
              enum: [
                "expense",
                "income",
                "transfer",
                "debt_create",
                "debt_payment",
                "budget_create",
                "balance_set",
              ],
              description: "نوع عملیات مالی",
            },
            amount: { type: Type.INTEGER, description: "مبلغ به تومان" },
            bankName: { type: Type.STRING, description: "نام بانک مبدا یا حساب اصلی" },
            toBankName: { type: Type.STRING, description: "نام بانک مقصد در انتقال" },
            isNewBank: { type: Type.BOOLEAN, description: "آیا بانک جدید است؟" },
            personName: { type: Type.STRING, description: "نام شخص در بدهی یا طلب" },
            debtType: { type: Type.STRING, enum: ["payable", "receivable"], description: "نوع بدهی یا طلب" },
            description: { type: Type.STRING, description: "شرح و علت" },
            categoryName: { type: Type.STRING, description: "دسته‌بندی" },
            isNewCategory: { type: Type.BOOLEAN, description: "دسته‌بندی جدید" },
            project: { type: Type.STRING, description: "پروژه" },
            merchant: { type: Type.STRING, description: "فروشنده یا طرف حساب" },
            paymentType: { type: Type.STRING, description: "نوع پرداخت" },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "تگ‌ها",
            },
            isNewTags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "تگ‌های جدید",
            },
            type: {
              type: Type.STRING,
              enum: ["expense", "income", "transfer", "debt_payment", "debt_receivable"],
              description: "نوع تراکنش مالی",
            },
            budgetPeriod: { type: Type.STRING, enum: ["monthly", "yearly", "project"] },
            isComplete: { type: Type.BOOLEAN, description: "آیا تمام فیلدهای حیاتی تکمیل شده است؟" },
            missingFields: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "فیلدهای باقیمانده برای پرسش از کاربر",
            },
            aiConfidence: { type: Type.NUMBER, description: "درجه اطمینان هوش مصنوعی" },
            userIntent: {
              type: Type.STRING,
              enum: ["provide_info", "confirm", "reject", "edit_field", "cancel"],
              description: "قصد کاربر",
            },
            nextAssistantPrompt: { type: Type.STRING, description: "سؤال بعدی هوش مصنوعی" },
            confirmationPrompt: { type: Type.STRING, description: "متن صوتی پرسش تأیید" },
            isAmbiguous: { type: Type.BOOLEAN, description: "آیا در تشخیص مبلغ یا مورد ابهام وجود دارد؟" },
            ambiguityReason: { type: Type.STRING, description: "علت ابهام در مبلغ یا تراکنش" },
          },
          required: [
            "intentType",
            "bankName",
            "isNewBank",
            "description",
            "categoryName",
            "tags",
            "type",
            "isComplete",
            "missingFields",
            "aiConfidence",
            "userIntent",
            "nextAssistantPrompt",
          ],
        },
      },
    });

    const parsedData = JSON.parse(response.text || "{}");
    res.json({ success: true, data: parsedData });
  } catch (error: any) {
    console.error("Gemini Voice Parse Error:", error);
    res.status(500).json({ error: "خطا در پردازش هوش مصنوعی: " + (error?.message || "نامشخص") });
  }
});

// 2. Natural Language Financial Reporting & Analytics (گزارش هوشمند و پرسش و پاسخ مالی)
app.post("/api/gemini/smart-query", async (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || "global";
    const rateCheck = checkRateLimit(`query_${clientIp}`, 40, 60000);
    if (!rateCheck.allowed) {
      return res.status(429).json({
        error: `محدودیت تعداد پرسش‌ها: لطفاً پس از ${rateCheck.retryAfter} ثانیه مجدداً سوال فرمایید.`,
      });
    }

    const {
      query,
      conversationHistory = [],
      previousQuery = null,
      transactions = [],
      banks = [],
      categories = [],
      debts = [],
      budgets = [],
    } = req.body;

    if (!query) {
      return res.status(400).json({ error: "پرسش کاربر ارسال نشده است." });
    }

    if (typeof query === "string" && query.length > 2000) {
      return res.status(400).json({ error: "طول پرسش بیش از حد مجاز است." });
    }

    const availableBankNames = banks.map((b: any) => b.name).join("، ");
    const availableCategoryNames = categories.map((c: any) => c.name).join("، ");
    const availableDebts = debts.map((d: any) => `${d.personName} (${d.type === 'payable' ? 'بدهی' : 'طلب'}: مانده ${d.remainingAmount?.toLocaleString('fa-IR')} ت)`).join("، ");

    // Step 1: Parse Natural Language into Structured Query with Gemini
    const parserSystemInstruction = `
شما تحلیل‌گر هوشمند پرسش‌های مالی به زبان فارسی در اپلیکیشن مدیریت مالی «حسابیار» هستید.
وظیفه شما تبدیل دقیق پرسش کاربر (متنی یا صوتی) و سوالات ادامه‌دار (Follow-up) به یک Structured Query استاندارد است.

شما به هیچ وجه نباید عدد مالی حدس بزنید. محاسبات ریاضی به صورت قطعی روی دیتابیس انجام می‌شود.

انواع Intent:
- "expense_report": مجموع هزینه‌ها
- "income_report": مجموع درآمدها
- "net_cash_flow": جریان نقدی (درآمد منهای هزینه)
- "debt_report": وضعیت بدهی‌ها، طلب‌ها یا بدهی به یک شخص خاص (مانند «چقدر به علی بدهکارم؟»، «وضعیت بدهی‌هام چطوره؟»، «چقدر طلب دارم؟»)
- "budget_report": وضعیت مصرف بودجه‌ها و هشدارها
- "bank_balance_report": موجودی یک بانک خاص یا کل موجودی حساب‌ها (مانند «موجودی سامان چقدره؟»، «کل دارایی من چقدره؟»)
- "category_breakdown": تفکیک هزینه‌ها بر اساس دسته‌بندی
- "bank_breakdown": تفکیک هزینه‌ها بر اساس بانک
- "project_breakdown": تفکیک هزینه‌ها بر اساس پروژه‌ها
- "time_comparison": مقایسه دو بازه زمانی (مثلاً این ماه با ماه قبل)
- "top_transactions": بیشترین هزینه‌ها یا مبالغ پرداختی
- "project_detail": گزارش تفصیلی یک پروژه خاص (مثل خزرشهر)
- "transaction_search": جستجوی متن یا کلمه در تراکنش‌ها
- "financial_health_report": گزارش سلامت مالی، ارزش خالص (Net Worth) و دارایی کل
- "general_report": گزارش جامع وضعیت مالی

فیلدهای تکمیلی:
- personName: در صورت پرسش درباره بدهی یا طلب شخص خاص (مثلاً "علی"، "رضا")
- debtType: "payable" (بدهی من به دیگران) یا "receivable" (طلب من از دیگران) یا "all"
- dateRange.type: "all", "today", "yesterday", "this_week", "last_week", "this_month", "last_month", "last_3_months", "this_year", "persian_month", "persian_season", "custom"
- isFollowUp: آیا سوال ادامه‌دار است؟ (مثلاً بعد از «چقدر به علی بدهکارم؟» کاربر می‌گوید: «رضا چی؟» -> isFollowUp=true, intent="debt_report", personName="رضا")

بانک‌های تعریف شده: ${availableBankNames}
دسته‌بندی‌های تعریف شده: ${availableCategoryNames}
اشخاص و بدهی‌ها/طلب‌ها: ${availableDebts}
`;

    const parserPrompt = `
تاریخ امروز: ${new Date().toISOString().split("T")[0]}
تاریخچه مکالمه اخیر: ${JSON.stringify(conversationHistory.slice(-4))}
کوئری قبلی: ${JSON.stringify(previousQuery)}
پرسش جدید کاربر: "${query}"
`;

    const parseResponse = await ai.models.generateContent({
      model: "gemini-3.7-flash",
      contents: parserPrompt,
      config: {
        systemInstruction: parserSystemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            intent: {
              type: Type.STRING,
              enum: [
                "expense_report",
                "income_report",
                "net_cash_flow",
                "debt_report",
                "budget_report",
                "bank_balance_report",
                "category_breakdown",
                "bank_breakdown",
                "project_breakdown",
                "tag_breakdown",
                "daily_trend",
                "weekly_trend",
                "monthly_trend",
                "annual_trend",
                "time_comparison",
                "top_transactions",
                "threshold_transactions",
                "project_detail",
                "transaction_search",
                "financial_health_report",
                "general_report",
              ],
            },
            dateRange: {
              type: Type.OBJECT,
              properties: {
                type: {
                  type: Type.STRING,
                  enum: [
                    "all",
                    "today",
                    "yesterday",
                    "this_week",
                    "last_week",
                    "this_month",
                    "last_month",
                    "last_3_months",
                    "last_6_months",
                    "this_year",
                    "last_year",
                    "year_to_date",
                    "persian_month",
                    "persian_season",
                    "custom",
                  ],
                },
                persianMonth: { type: Type.STRING },
                persianSeason: { type: Type.STRING },
                startDate: { type: Type.STRING },
                endDate: { type: Type.STRING },
                label: { type: Type.STRING },
              },
              required: ["type"],
            },
            personName: { type: Type.STRING },
            debtType: { type: Type.STRING, enum: ["payable", "receivable", "all"] },
            project: { type: Type.STRING },
            category: { type: Type.STRING },
            bank: { type: Type.STRING },
            tag: { type: Type.STRING },
            merchant: { type: Type.STRING },
            searchKeyword: { type: Type.STRING },
            transactionType: { type: Type.STRING, enum: ["expense", "income", "transfer", "debt_payment", "debt_receivable", "all"] },
            minAmount: { type: Type.NUMBER },
            maxAmount: { type: Type.NUMBER },
            sortBy: { type: Type.STRING, enum: ["amount_desc", "amount_asc", "date_desc", "date_asc"] },
            groupBy: { type: Type.STRING, enum: ["category", "bank", "project", "tag", "month", "day", "week", "none"] },
            isFollowUp: { type: Type.BOOLEAN },
          },
          required: ["intent", "dateRange"],
        },
      },
    });

    const structuredQuery = JSON.parse(parseResponse.text || "{}");

    // Inherit follow-up context if needed
    if (structuredQuery.isFollowUp && previousQuery) {
      if (!structuredQuery.project && previousQuery.project) structuredQuery.project = previousQuery.project;
      if (!structuredQuery.bank && previousQuery.bank) structuredQuery.bank = previousQuery.bank;
      if (!structuredQuery.category && previousQuery.category) structuredQuery.category = previousQuery.category;
      if (!structuredQuery.personName && previousQuery.personName && structuredQuery.intent === 'debt_report') {
        structuredQuery.personName = previousQuery.personName;
      }
      if (structuredQuery.dateRange.type === "all" && previousQuery.dateRange?.type && previousQuery.dateRange.type !== "all") {
        structuredQuery.dateRange = previousQuery.dateRange;
      }
    }

    // Step 2: Handle Specialized Intents (Debt, Budget, Bank Balance, Financial Health)
    if (structuredQuery.intent === "debt_report") {
      let matchedDebts = debts;
      if (structuredQuery.personName) {
        const pLower = structuredQuery.personName.toLowerCase().trim();
        matchedDebts = debts.filter((d: any) => d.personName.toLowerCase().includes(pLower));
      }
      if (structuredQuery.debtType && structuredQuery.debtType !== 'all') {
        matchedDebts = matchedDebts.filter((d: any) => d.type === structuredQuery.debtType);
      }

      const totalPayable = matchedDebts.filter((d: any) => d.type === 'payable').reduce((sum: number, d: any) => sum + (d.remainingAmount ?? d.amount ?? 0), 0);
      const totalReceivable = matchedDebts.filter((d: any) => d.type === 'receivable').reduce((sum: number, d: any) => sum + (d.remainingAmount ?? d.amount ?? 0), 0);

      const debtSummary = `مجموع بدهی‌های شما به دیگران: ${totalPayable.toLocaleString('fa-IR')} تومان | مجموع طلب‌های شما: ${totalReceivable.toLocaleString('fa-IR')} تومان`;
      
      let answer = "";
      if (matchedDebts.length === 0) {
        answer = structuredQuery.personName
          ? `هیچ بدهی یا طلبی به نام «${structuredQuery.personName}» ثبت نشده است.`
          : `هیچ بدهی یا طلب بازی در سیستم ثبت نشده است.`;
      } else if (structuredQuery.personName && matchedDebts.length > 0) {
        const d = matchedDebts[0];
        answer = d.type === 'payable'
          ? `شما مبلغ ${d.remainingAmount.toLocaleString('fa-IR')} تومان به ${d.personName} بدهکار هستید (${d.description || 'بدون شرح'}). تاکنون ${(d.paidAmount || 0).toLocaleString('fa-IR')} تومان پرداخت شده است.`
          : `شما مبلغ ${d.remainingAmount.toLocaleString('fa-IR')} تومان از ${d.personName} طلب دارید (${d.description || 'بدون شرح'}).`;
      } else {
        answer = `شما در مجموع ${totalPayable.toLocaleString('fa-IR')} تومان بدهی باز و ${totalReceivable.toLocaleString('fa-IR')} تومان طلب از دیگران دارید.`;
      }

      return res.json({
        success: true,
        data: {
          query,
          structuredQuery,
          answer,
          shortSummary: answer,
          bulletPoints: matchedDebts.map((d: any) => `${d.personName}: ${d.remainingAmount.toLocaleString('fa-IR')} تومان (${d.type === 'payable' ? 'بدهی شما' : 'طلب شما'})`),
          totalAmount: totalPayable + totalReceivable,
          transactionCount: matchedDebts.length,
          incomeTotal: totalReceivable,
          expenseTotal: totalPayable,
          netCashFlow: totalReceivable - totalPayable,
          matchedTransactionIds: [],
          categoryBreakdown: [],
          bankBreakdown: [],
          projectBreakdown: [],
          chartTitle: "وضعیت بدهی‌ها و مطالبات",
          chartData: [
            { label: "بدهی‌ها (پرداختنی)", value: totalPayable, color: "#ef4444" },
            { label: "طلب‌ها (دریافتنی)", value: totalReceivable, color: "#10b981" },
          ],
          keyInsights: [
            totalPayable > 0 ? `پیشنهاد می‌شود برای تسویه ${totalPayable.toLocaleString('fa-IR')} تومان بدهی برنامه‌ریزی کنید.` : "هیچ بدهی معوقه‌ای ندارید.",
          ],
          hasData: matchedDebts.length > 0,
        }
      });
    }

    if (structuredQuery.intent === "bank_balance_report") {
      let targetBanks = banks;
      if (structuredQuery.bank) {
        const bLower = structuredQuery.bank.toLowerCase().trim();
        targetBanks = banks.filter((b: any) => b.name.toLowerCase().includes(bLower));
      }

      const totalBalance = targetBanks.reduce((sum: number, b: any) => sum + (b.balance || 0), 0);
      let answer = "";
      if (targetBanks.length === 1) {
        const b = targetBanks[0];
        answer = `موجودی فعلی ${b.name} برابر با ${b.balance.toLocaleString('fa-IR')} تومان است.`;
      } else {
        answer = `مجموع موجودی حساب‌های بانکی شما ${totalBalance.toLocaleString('fa-IR')} تومان است.`;
      }

      return res.json({
        success: true,
        data: {
          query,
          structuredQuery,
          answer,
          shortSummary: answer,
          bulletPoints: targetBanks.map((b: any) => `${b.name}: ${b.balance.toLocaleString('fa-IR')} تومان`),
          totalAmount: totalBalance,
          transactionCount: targetBanks.length,
          incomeTotal: totalBalance,
          expenseTotal: 0,
          netCashFlow: totalBalance,
          matchedTransactionIds: [],
          categoryBreakdown: [],
          bankBreakdown: targetBanks.map((b: any) => ({ name: b.name, amount: b.balance, percentage: totalBalance > 0 ? Math.round((b.balance / totalBalance) * 100) : 0 })),
          projectBreakdown: [],
          chartTitle: "موجودی حساب‌های بانکی",
          chartData: targetBanks.map((b: any) => ({ label: b.name, value: b.balance, color: b.accentColor })),
          keyInsights: ["موجودی حساب‌ها به صورت خودکار با ثبت هزینه‌ها، درآمدها و انتقالات بروزرسانی می‌شود."],
          hasData: true,
        }
      });
    }

    // Step 3: Deterministic Filtering & Aggregation on REAL Transactions
    const now = new Date();
    const currentYear = now.getFullYear();

    // Jalali Month Bounds
    const JALALI_OFFSETS: Record<string, { sm: number; sd: number; em: number; ed: number }> = {
      فروردین: { sm: 2, sd: 20, em: 3, ed: 19 },
      اردیبهشت: { sm: 3, sd: 20, em: 4, ed: 20 },
      خرداد: { sm: 4, sd: 21, em: 5, ed: 20 },
      تیر: { sm: 5, sd: 21, em: 6, ed: 21 },
      مرداد: { sm: 6, sd: 22, em: 7, ed: 21 },
      شهریور: { sm: 7, sd: 22, em: 8, ed: 21 },
      مهر: { sm: 8, sd: 22, em: 9, ed: 21 },
      آبان: { sm: 9, sd: 22, em: 10, ed: 20 },
      آذر: { sm: 10, sd: 21, em: 11, ed: 20 },
      دی: { sm: 11, sd: 21, em: 0, ed: 19 },
      بهمن: { sm: 0, sd: 20, em: 1, ed: 18 },
      اسفند: { sm: 1, sd: 19, em: 2, ed: 19 },
    };

    let startFilterTime: number | null = null;
    let endFilterTime: number | null = null;
    let prevStartTime: number | null = null;
    let prevEndTime: number | null = null;
    let dateRangeLabel = "کل بازه زمانی";

    const dr = structuredQuery.dateRange || { type: "all" };

    if (dr.type === "today") {
      startFilterTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).getTime();
      endFilterTime = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).getTime();
      dateRangeLabel = "امروز";
    } else if (dr.type === "yesterday") {
      const y = new Date(now.getTime() - 24 * 3600 * 1000);
      startFilterTime = new Date(y.getFullYear(), y.getMonth(), y.getDate(), 0, 0, 0).getTime();
      endFilterTime = new Date(y.getFullYear(), y.getMonth(), y.getDate(), 23, 59, 59).getTime();
      dateRangeLabel = "دیروز";
    } else if (dr.type === "this_week") {
      startFilterTime = new Date(now.getTime() - 7 * 24 * 3600 * 1000).getTime();
      endFilterTime = now.getTime();
      prevStartTime = new Date(now.getTime() - 14 * 24 * 3600 * 1000).getTime();
      prevEndTime = startFilterTime;
      dateRangeLabel = "۷ روز اخیر (این هفته)";
    } else if (dr.type === "last_week") {
      endFilterTime = new Date(now.getTime() - 7 * 24 * 3600 * 1000).getTime();
      startFilterTime = new Date(now.getTime() - 14 * 24 * 3600 * 1000).getTime();
      dateRangeLabel = "هفته گذشته";
    } else if (dr.type === "this_month") {
      startFilterTime = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0).getTime();
      endFilterTime = now.getTime();
      prevStartTime = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0).getTime();
      prevEndTime = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).getTime();
      dateRangeLabel = "ماه جاری (۳۰ روز گذشته)";
    } else if (dr.type === "last_month") {
      startFilterTime = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0).getTime();
      endFilterTime = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).getTime();
      dateRangeLabel = "ماه قبل";
    } else if (dr.type === "last_3_months") {
      startFilterTime = new Date(now.getTime() - 90 * 24 * 3600 * 1000).getTime();
      endFilterTime = now.getTime();
      dateRangeLabel = "۳ ماه گذشته";
    } else if (dr.type === "last_6_months") {
      startFilterTime = new Date(now.getTime() - 180 * 24 * 3600 * 1000).getTime();
      endFilterTime = now.getTime();
      dateRangeLabel = "۶ ماه گذشته";
    } else if (dr.type === "this_year" || dr.type === "year_to_date") {
      startFilterTime = new Date(currentYear, 2, 20, 0, 0, 0).getTime();
      endFilterTime = now.getTime();
      dateRangeLabel = "سال جاری (از اول فروردین)";
    } else if (dr.type === "persian_month" && dr.persianMonth) {
      const matched = Object.keys(JALALI_OFFSETS).find((k) => dr.persianMonth.includes(k));
      if (matched) {
        const off = JALALI_OFFSETS[matched];
        startFilterTime = new Date(currentYear, off.sm, off.sd, 0, 0, 0).getTime();
        endFilterTime = new Date(currentYear, off.em, off.ed, 23, 59, 59).getTime();
        dateRangeLabel = `ماه ${matched}`;
      }
    }

    // Filter list
    const matchedTransactions = transactions.filter((tx: any) => {
      const txTime = new Date(tx.date || tx.createdAt).getTime();
      if (startFilterTime && txTime < startFilterTime) return false;
      if (endFilterTime && txTime > endFilterTime) return false;

      // Note: transfer is filtered out of standard expense/income aggregations unless specifically asked
      if (structuredQuery.transactionType && structuredQuery.transactionType !== "all") {
        if (tx.type !== structuredQuery.transactionType) return false;
      } else if (tx.type === 'transfer' && structuredQuery.intent !== 'transaction_search') {
        // Exclude transfer from expense/income reports by default
        return false;
      }

      if (structuredQuery.bank && structuredQuery.bank.trim()) {
        const qb = structuredQuery.bank.toLowerCase().trim();
        const bName = (tx.bankName || "").toLowerCase();
        if (!bName.includes(qb) && !qb.includes(bName)) return false;
      }

      if (structuredQuery.category && structuredQuery.category.trim()) {
        const qc = structuredQuery.category.toLowerCase().trim();
        const cName = (tx.categoryName || "").toLowerCase();
        if (!cName.includes(qc) && !qc.includes(cName)) return false;
      }

      if (structuredQuery.project && structuredQuery.project.trim()) {
        const qp = structuredQuery.project.toLowerCase().trim();
        const pName = (tx.project || "").toLowerCase();
        const desc = (tx.description || "").toLowerCase();
        const tags = (tx.tags || []).map((t: string) => t.toLowerCase());
        if (!pName.includes(qp) && !desc.includes(qp) && !tags.some((t: string) => t.includes(qp))) return false;
      }

      if (structuredQuery.tag && structuredQuery.tag.trim()) {
        const qt = structuredQuery.tag.toLowerCase().trim().replace(/^#/, "");
        const tags = (tx.tags || []).map((t: string) => t.toLowerCase());
        if (!tags.some((t: string) => t.includes(qt))) return false;
      }

      if (structuredQuery.merchant && structuredQuery.merchant.trim()) {
        const qm = structuredQuery.merchant.toLowerCase().trim();
        const mName = (tx.merchant || "").toLowerCase();
        const desc = (tx.description || "").toLowerCase();
        if (!mName.includes(qm) && !desc.includes(qm)) return false;
      }

      if (structuredQuery.minAmount && tx.amount < structuredQuery.minAmount) return false;
      if (structuredQuery.maxAmount && tx.amount > structuredQuery.maxAmount) return false;

      if (structuredQuery.searchKeyword && structuredQuery.searchKeyword.trim()) {
        const kw = structuredQuery.searchKeyword.toLowerCase().trim();
        const inDesc = (tx.description || "").toLowerCase().includes(kw);
        const inProj = (tx.project || "").toLowerCase().includes(kw);
        const inMerch = (tx.merchant || "").toLowerCase().includes(kw);
        const inBank = (tx.bankName || "").toLowerCase().includes(kw);
        const inCat = (tx.categoryName || "").toLowerCase().includes(kw);
        const inTags = (tx.tags || []).some((t: string) => t.toLowerCase().includes(kw));
        if (!inDesc && !inProj && !inMerch && !inBank && !inCat && !inTags) return false;
      }

      return true;
    });

    const hasData = matchedTransactions.length > 0;
    let totalAmount = 0;
    let incomeTotal = 0;
    let expenseTotal = 0;
    let highestTx: any = null;

    const catMap = new Map<string, number>();
    const bankMap = new Map<string, number>();
    const projMap = new Map<string, number>();

    matchedTransactions.forEach((t: any) => {
      totalAmount += t.amount;
      if (t.type === "income" || t.type === "debt_receivable") incomeTotal += t.amount;
      else if (t.type === "expense" || t.type === "debt_payment") expenseTotal += t.amount;

      if (!highestTx || t.amount > highestTx.amount) highestTx = t;

      catMap.set(t.categoryName || "سایر", (catMap.get(t.categoryName || "سایر") || 0) + t.amount);
      bankMap.set(t.bankName || "تعیین نشده", (bankMap.get(t.bankName || "تعیین نشده") || 0) + t.amount);
      if (t.project) projMap.set(t.project, (projMap.get(t.project) || 0) + t.amount);
    });

    const averageAmount = hasData ? Math.round(totalAmount / matchedTransactions.length) : 0;
    const netCashFlow = incomeTotal - expenseTotal;

    const categoryBreakdown = Array.from(catMap.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        percentage: totalAmount > 0 ? Math.round((amount / totalAmount) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const bankBreakdown = Array.from(bankMap.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        percentage: totalAmount > 0 ? Math.round((amount / totalAmount) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const projectBreakdown = Array.from(projMap.entries())
      .map(([name, amount]) => ({
        name,
        amount,
        percentage: totalAmount > 0 ? Math.round((amount / totalAmount) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    // Period Comparison Data
    let comparison = null;
    if (prevStartTime && prevEndTime) {
      const prevTxs = transactions.filter((t: any) => {
        const time = new Date(t.date || t.createdAt).getTime();
        return time >= prevStartTime! && time <= prevEndTime!;
      });
      const prevTotal = prevTxs.reduce((sum: number, t: any) => sum + (t.type === "expense" ? t.amount : 0), 0);
      const diff = totalAmount - prevTotal;
      const pct = prevTotal > 0 ? Math.round((diff / prevTotal) * 100) : totalAmount > 0 ? 100 : 0;
      comparison = {
        prevTotal,
        diff,
        pct: Math.abs(pct),
        direction: diff > 0 ? "افزایش" : diff < 0 ? "کاهش" : "بدون تغییر",
      };
    }

    // Step 4: Format Response with Gemini using EXACT calculated numbers
    if (!hasData) {
      return res.json({
        success: true,
        data: {
          query,
          structuredQuery,
          answer: `برای ${dateRangeLabel} اطلاعاتی پیدا نکردم.`,
          shortSummary: `برای این بازه اطلاعاتی ثبت نشده است.`,
          bulletPoints: [],
          totalAmount: 0,
          transactionCount: 0,
          averageAmount: 0,
          incomeTotal: 0,
          expenseTotal: 0,
          netCashFlow: 0,
          matchedTransactionIds: [],
          categoryBreakdown: [],
          bankBreakdown: [],
          projectBreakdown: [],
          keyInsights: ["در صورت نیاز بازه زمانی یا فیلترهای دیگر را امتحان کنید."],
          hasData: false,
        },
      });
    }

    const formatterSystem = `
شما سخنگوی حسابداری هوشمند حسابیار هستید.
اعداد و محاسبات ریاضی دقیق از دیتابیس استخراج شده‌اند و حق تغییر دادن حتی یک ریال از ارقام را ندارید.

وظایف:
1. ایجاد پاسخ فارسی روان، جذاب، کاملاً دقیق و مودبانه بر اساس اعداد واقعی داده شده.
2. تولید shortSummary کوتاه (۱ جمله) برای بازپخش صوتی (Text-to-Speech).
3. ارائه ۲ الی ۳ مورد bulletPoints کلیدی (مثلاً بیشترین هزینه، بیشترین پروژه یا بیشترین پرداخت).
4. ارائه ۱ الی ۲ نکته تحلیلی قابل اثبات (keyInsights).

پاسخ را با فونت عددی فارسی یا تومان بیان کن.
`;

    const formatterPrompt = `
پرسش کاربر: "${query}"
بازه زمانی: ${dateRangeLabel}
مجموع مبلغ قطعی: ${totalAmount.toLocaleString("fa-IR")} تومان
تعداد تراکنش‌ها: ${matchedTransactions.length} عدد
میانگین هر تراکنش: ${averageAmount.toLocaleString("fa-IR")} تومان
بیشترین تراکنش: ${highestTx ? `${highestTx.description} به مبلغ ${highestTx.amount.toLocaleString("fa-IR")} تومان از ${highestTx.bankName}` : "ندارد"}
تفکیک دسته‌ها: ${JSON.stringify(categoryBreakdown.slice(0, 4))}
تفکیک بانک‌ها: ${JSON.stringify(bankBreakdown.slice(0, 4))}
تفکیک پروژه‌ها: ${JSON.stringify(projectBreakdown.slice(0, 3))}
اطلاعات مقایسه با دوره قبل: ${comparison ? JSON.stringify(comparison) : "ندارد"}
`;

    const formatResponse = await ai.models.generateContent({
      model: "gemini-3.7-flash",
      contents: formatterPrompt,
      config: {
        systemInstruction: formatterSystem,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            answer: { type: Type.STRING, description: "پاسخ مشروح و دقیق به زبان فارسی" },
            shortSummary: { type: Type.STRING, description: "خلاصه کوتاه برای پخش صوتی TTS" },
            bulletPoints: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "نکات برجسته و آماری کلیدی",
            },
            chartTitle: { type: Type.STRING, description: "عنوان بهینه برای نمودار" },
            keyInsights: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "بینش‌های مالی قابل اثبات",
            },
          },
          required: ["answer", "shortSummary", "bulletPoints"],
        },
      },
    });

    const parsedFormatted = JSON.parse(formatResponse.text || "{}");

    // Chart Data Preparation
    let chartData = categoryBreakdown.map((c) => ({ label: c.name, value: c.amount }));
    if (structuredQuery.bank || structuredQuery.intent === "bank_breakdown") {
      chartData = bankBreakdown.map((b) => ({ label: b.name, value: b.amount }));
    } else if (structuredQuery.project || structuredQuery.intent === "project_breakdown") {
      chartData = projectBreakdown.map((p) => ({ label: p.name, value: p.amount }));
    }

    res.json({
      success: true,
      data: {
        query,
        structuredQuery,
        answer: parsedFormatted.answer,
        shortSummary: parsedFormatted.shortSummary,
        bulletPoints: parsedFormatted.bulletPoints || [],
        totalAmount,
        transactionCount: matchedTransactions.length,
        averageAmount,
        incomeTotal,
        expenseTotal,
        netCashFlow,
        matchedTransactionIds: matchedTransactions.map((t: any) => t.id),
        categoryBreakdown,
        bankBreakdown,
        projectBreakdown,
        chartTitle: parsedFormatted.chartTitle || `نمودار ${dateRangeLabel}`,
        chartData,
        keyInsights: parsedFormatted.keyInsights || [],
        hasData: true,
      },
    });
  } catch (error: any) {
    console.error("Smart query error:", error);
    res.status(500).json({ error: "خطا در پردازش گزارش هوشمند: " + (error?.message || "نامشخص") });
  }
});

// 3. Proactive Financial Advice & Insights
app.post("/api/gemini/financial-insights", async (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || "global";
    const rateCheck = checkRateLimit(`insights_${clientIp}`, 20, 60000);
    if (!rateCheck.allowed) {
      return res.status(429).json({
        error: `محدودیت درخواست مشاوره: لطفاً پس از ${rateCheck.retryAfter} ثانیه مجدداً تلاش فرمایید.`,
      });
    }

    const { transactions = [], categories = [] } = req.body;
    const prompt = `
بر اساس تراکنش‌های ثبت شده در سیستم، 3 نکته یا پیشنهاد مالی هوشمند و کاربردی برای کاربر تولید کن.
تراکنش‌ها: ${JSON.stringify(transactions.slice(0, 50))}
`;
    const response = await ai.models.generateContent({
      model: "gemini-3.7-flash",
      contents: prompt,
      config: {
        systemInstruction: "شما مشاور مالی هوشمند حسابیار هستید. پیشنهادهای بهینه‌سازی بودجه، آگاهی از بیشترین هزینه‌ها و کنترل مخارج را به فارسی ارائه دهید.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            tips: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  type: { type: Type.STRING, enum: ["warning", "tip", "positive"] },
                },
                required: ["title", "description", "type"],
              },
            },
          },
          required: ["tips"],
        },
      },
    });
    res.json({ success: true, data: JSON.parse(response.text || "{}") });
  } catch (error: any) {
    res.status(500).json({ error: error?.message || "خطا در دریافت پیشنهادها" });
  }
});

// Vite middleware for development / static files for production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`حسابیار Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
