// Words used by both the screens and the files, so a report and its Excel never disagree.
export const STATES = {
  approved: 'معتمد',
  pending: 'بانتظار الاعتماد',
  returned: 'أُعيد للتعديل',
  draft: 'مسودة لم تُرسل',
  none: 'لم يسجّل',
  off: 'غير مطلوب',
  later: 'لم يأتِ بعد'
};

export const ROLES = {
  registrar: 'صاحب مهمة تسجيل',
  manager: 'المدير',
  archivist: 'المؤرشف',
  founder: 'المؤسس',
  tech: 'المدير التقني'
};

export const REPORTS = { daily: 'التقرير اليومي', weekly: 'التقرير الأسبوعي', monthly: 'التقرير الشهري' };

export const CATEGORIES = ['كتاب وارد', 'كتاب صادر', 'محضر', 'عقد', 'فاتورة', 'صور', 'أخرى'];

export const percent = (part, whole) => whole ? `${Math.round(part / whole * 100)}%` : '–';
