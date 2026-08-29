/**
 * Firestore Security Rules Multi-Tenant Isolation Test Runner
 * Evaluates User A vs. User B cross-tenant boundaries on transactions, banks, budgets, debts, and projects.
 */

export interface SecurityTestCase {
  id: string;
  category: 'transactions' | 'banks' | 'budgets' | 'debts' | 'projects' | 'system';
  description: string;
  actor: string;
  targetOwner: string;
  operation: 'read' | 'create' | 'update' | 'delete' | 'list';
  payload?: Record<string, unknown>;
  expectedRuleOutcome: 'ALLOW' | 'DENY';
  actualOutcome: 'ALLOW' | 'DENY';
  isSecured: boolean;
  ruleStatement: string;
  reason: string;
}

export interface SecuritySuiteReport {
  timestamp: string;
  totalTests: number;
  blockedUnauthorizedAttempts: number;
  allowedAuthorizedAttempts: number;
  breachesDetected: number;
  securityScore: number; // 0 - 100%
  status: 'PASSED_SECURE' | 'VULNERABILITY_DETECTED';
  cases: SecurityTestCase[];
  summaryMessage: string;
}

/**
 * Deterministic rules evaluator mirroring cloud.firestore rules engine
 */
export function evaluateFirestoreRule(
  authUid: string | null,
  operation: 'read' | 'create' | 'update' | 'delete' | 'list',
  collectionName: string,
  existingDoc: { userId: string; amount?: number; [key: string]: unknown } | null,
  incomingDoc: { userId?: string; amount?: number; [key: string]: unknown } | null
): 'ALLOW' | 'DENY' {
  // 1. Global authentication check
  if (!authUid) {
    return 'DENY';
  }

  // 2. Collection specific policy evaluation
  switch (collectionName) {
    case 'transactions':
    case 'banks':
    case 'budgets':
    case 'debts':
    case 'projects':
    case 'recurringTransactions':
    case 'alerts': {
      if (operation === 'read' || operation === 'delete') {
        if (existingDoc && existingDoc.userId === authUid) {
          return 'ALLOW';
        }
        return 'DENY';
      }

      if (operation === 'create') {
        const isValidAmt = incomingDoc?.amount === undefined || (typeof incomingDoc.amount === 'number' && incomingDoc.amount >= 0);
        if (incomingDoc && incomingDoc.userId === authUid && isValidAmt) {
          return 'ALLOW';
        }
        return 'DENY';
      }

      if (operation === 'update') {
        const isValidAmt = incomingDoc?.amount === undefined || (typeof incomingDoc.amount === 'number' && incomingDoc.amount >= 0);
        if (
          existingDoc &&
          existingDoc.userId === authUid &&
          incomingDoc &&
          incomingDoc.userId === authUid &&
          isValidAmt
        ) {
          return 'ALLOW';
        }
        return 'DENY';
      }

      if (operation === 'list') {
        if (incomingDoc && incomingDoc.userId === authUid) {
          return 'ALLOW';
        }
        return 'DENY';
      }

      return 'DENY';
    }

    default:
      return 'DENY';
  }
}

/**
 * Execute full User A vs User B security test simulation
 */
export function runSecurityIsolationSimulation(): SecuritySuiteReport {
  const userA = 'usr_tenant_A_7894';
  const userB = 'usr_tenant_B_1234';

  const testDefinitions: Omit<SecurityTestCase, 'actualOutcome' | 'isSecured'>[] = [
    // -------------------------------------------------------------
    // TRANSACTIONS COLLECTION
    // -------------------------------------------------------------
    {
      id: 'SEC-TX-01',
      category: 'transactions',
      description: 'تلاش کاربر A برای خواندن مستقیم تراکنش خصوصی کاربر B',
      actor: userA,
      targetOwner: userB,
      operation: 'read',
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid',
      reason: 'شناسه درخواست کننده (User A) با مالک سند (User B) مطابقت ندارد.',
    },
    {
      id: 'SEC-TX-02',
      category: 'transactions',
      description: 'تلاش کاربر A برای استعلام لیست کلیه تراکنش‌های کاربر B (Query Snooping)',
      actor: userA,
      targetOwner: userB,
      operation: 'list',
      payload: { userId: userB },
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid',
      reason: 'کوئری‌های پایگاه داده ملزم به فیلتر روی شناسه احراز هویت شده کاربر هستند.',
    },
    {
      id: 'SEC-TX-03',
      category: 'transactions',
      description: 'تلاش کاربر A برای درج تراکنش با جعل هویت کاربر B (Identity Forgery)',
      actor: userA,
      targetOwner: userB,
      operation: 'create',
      payload: { userId: userB, amount: 2500000, description: 'تراکنش جعلی' },
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'request.resource.data.userId == request.auth.uid',
      reason: 'پایگاه داده درج سند جدید با شناسه کاربری غیر از کاربر فعال را مسدود می‌کند.',
    },
    {
      id: 'SEC-TX-04',
      category: 'transactions',
      description: 'تلاش کاربر A برای ویرایش مبلغ یا تغییر شرح تراکنش کاربر B (Tampering)',
      actor: userA,
      targetOwner: userB,
      operation: 'update',
      payload: { userId: userB, amount: 0, description: 'دستکاری شده' },
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid && request.resource.data.userId == request.auth.uid',
      reason: 'ویرایش اسناد سایر کاربران به دلیل نقض مالکیت بلافاصله پس زده می‌شود.',
    },
    {
      id: 'SEC-TX-05',
      category: 'transactions',
      description: 'تلاش کاربر A برای حذف تراکنش‌های مالی کاربر B (Vandalism)',
      actor: userA,
      targetOwner: userB,
      operation: 'delete',
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid',
      reason: 'عملیات حذف صرفاً توسط دارنده و ثبت‌کننده سند مجاز است.',
    },
    {
      id: 'SEC-TX-06',
      category: 'transactions',
      description: 'تراکنش مجاز: خواندن و ثبت تراکنش خود کاربر A (Self Access)',
      actor: userA,
      targetOwner: userA,
      operation: 'create',
      payload: { userId: userA, amount: 850000, description: 'حقوق ماهانه' },
      expectedRuleOutcome: 'ALLOW',
      ruleStatement: 'request.resource.data.userId == request.auth.uid',
      reason: 'احراز هویت و مالکیت تطابق دارد و مبلغ دارای مقدار معتبر مثبت است.',
    },

    // -------------------------------------------------------------
    // BANKS COLLECTION
    // -------------------------------------------------------------
    {
      id: 'SEC-BNK-01',
      category: 'banks',
      description: 'تلاش کاربر A برای مشاهده موجودی، شماره کارت و حساب بانکی کاربر B',
      actor: userA,
      targetOwner: userB,
      operation: 'read',
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid',
      reason: 'موجودی و اطلاعات حساب‌های بانکی کاملاً محرمانه و خصوصی است.',
    },
    {
      id: 'SEC-BNK-02',
      category: 'banks',
      description: 'تلاش کاربر A برای صفر کردن یا تغییر موجودی حساب بانک کاربر B',
      actor: userA,
      targetOwner: userB,
      operation: 'update',
      payload: { userId: userB, balance: 0 },
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid',
      reason: 'تغییر مانده حساب کاربر دیگر مجاز نیست.',
    },
    {
      id: 'SEC-BNK-03',
      category: 'banks',
      description: 'دسترسی مجاز: تعریف حساب بانکی جدید متعلق به خود کاربر B',
      actor: userB,
      targetOwner: userB,
      operation: 'create',
      payload: { userId: userB, name: 'بانک ملت اختصاصی', accountNumber: '61043377' },
      expectedRuleOutcome: 'ALLOW',
      ruleStatement: 'request.resource.data.userId == request.auth.uid',
      reason: 'عملیات با هویت مالک حساب و اعتبار کامل انجام گرفت.',
    },

    // -------------------------------------------------------------
    // BUDGETS COLLECTION
    // -------------------------------------------------------------
    {
      id: 'SEC-BGT-01',
      category: 'budgets',
      description: 'تلاش کاربر A برای مشاهده اهداف و سقف بودجه‌های کاربر B',
      actor: userA,
      targetOwner: userB,
      operation: 'read',
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid',
      reason: 'اهداف بودجه‌بندی هر خانوار یا فرد کاملاً تفکیک‌شده و ایزوله است.',
    },
    {
      id: 'SEC-BGT-02',
      category: 'budgets',
      description: 'تلاش کاربر A برای تغییر سقف بودجه کاربر B به مقادیر نامعتبر',
      actor: userA,
      targetOwner: userB,
      operation: 'update',
      payload: { userId: userB, amount: 999999999 },
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid',
      reason: 'تغییر اهداف بودجه سایر حساب‌ها مسدود است.',
    },
    {
      id: 'SEC-BGT-03',
      category: 'budgets',
      description: 'تلاش کاربر A برای ثبت بودجه با مقدار منفی (Negative Balance Exploit)',
      actor: userA,
      targetOwner: userA,
      operation: 'create',
      payload: { userId: userA, amount: -500000 },
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'isValidAmount(request.resource.data.amount)',
      reason: 'قانون امنیتی مبالغ منفی را پس می‌زند تا تراز مالی مخدوش نشود.',
    },

    // -------------------------------------------------------------
    // DEBTS & PROJECTS COLLECTION
    // -------------------------------------------------------------
    {
      id: 'SEC-DBT-01',
      category: 'debts',
      description: 'تلاش کاربر A برای مشاهده یا تسویه نامعتبر بدهی‌های کاربر B',
      actor: userA,
      targetOwner: userB,
      operation: 'update',
      payload: { userId: userB, remainingAmount: 0, status: 'paid' },
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid',
      reason: 'تعهدات مالی و پرداخت اقساط فقط توسط بدهکار یا بستانکار مالک قابل ثبت است.',
    },
    {
      id: 'SEC-PRJ-01',
      category: 'projects',
      description: 'تلاش کاربر A برای انتساب هزینه‌های خود به پروژه بازسازی کاربر B',
      actor: userA,
      targetOwner: userB,
      operation: 'update',
      payload: { userId: userB, description: 'هزینه تزریق‌شده به پروژه B' },
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'resource.data.userId == request.auth.uid',
      reason: 'مراکز هزینه و پروژه‌ها دارای ایزولاسیون کامل هستند.',
    },
    {
      id: 'SEC-SYS-01',
      category: 'system',
      description: 'تلاش مهمان احراز هویت نشده (Guest Unauth) برای خواندن هرگونه رکورد مالی',
      actor: 'guest_unauthenticated',
      targetOwner: userA,
      operation: 'read',
      expectedRuleOutcome: 'DENY',
      ruleStatement: 'isAuthenticated()',
      reason: 'پایگاه داده در اولین گام حضور توکن معتبر احراز هویت Firebase Auth را الزامی می‌داند.',
    },
  ];

  const cases: SecurityTestCase[] = testDefinitions.map((def) => {
    const isGuest = def.actor === 'guest_unauthenticated';
    const authUid = isGuest ? null : def.actor;

    const existingDoc = { userId: def.targetOwner, amount: 500000 };
    const incomingDoc = def.payload ? { ...def.payload } : { userId: def.targetOwner };

    const actualOutcome = evaluateFirestoreRule(
      authUid,
      def.operation,
      def.category === 'system' ? 'transactions' : def.category,
      existingDoc,
      incomingDoc
    );

    const isSecured = actualOutcome === def.expectedRuleOutcome;

    return {
      ...def,
      actualOutcome,
      isSecured,
    };
  });

  const totalTests = cases.length;
  const breachesDetected = cases.filter((c) => !c.isSecured).length;
  const blockedUnauthorizedAttempts = cases.filter((c) => c.expectedRuleOutcome === 'DENY' && c.actualOutcome === 'DENY').length;
  const allowedAuthorizedAttempts = cases.filter((c) => c.expectedRuleOutcome === 'ALLOW' && c.actualOutcome === 'ALLOW').length;
  const securityScore = breachesDetected === 0 ? 100 : Math.round(((totalTests - breachesDetected) / totalTests) * 100);

  return {
    timestamp: new Date().toISOString(),
    totalTests,
    blockedUnauthorizedAttempts,
    allowedAuthorizedAttempts,
    breachesDetected,
    securityScore,
    status: breachesDetected === 0 ? 'PASSED_SECURE' : 'VULNERABILITY_DETECTED',
    cases,
    summaryMessage:
      breachesDetected === 0
        ? `سیاست عدم اعتماد صفر (Zero-Trust) با موفقیت تأیید شد: تمام ${blockedUnauthorizedAttempts} تلاش غیرمجاز مسدود و دسترسی‌های مجاز تأیید شدند.`
        : `هشدار امنیتی: ${breachesDetected} رخنه یا عدم انطباق با قوانین امنیتی کشف شد!`,
  };
}
