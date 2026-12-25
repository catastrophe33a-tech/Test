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

export const CATEGORIES = ['تقرير يومي', 'كتاب وارد', 'كتاب صادر', 'محضر', 'عقد', 'فاتورة', 'صور', 'أخرى'];

export const percent = (part, whole) => whole ? `${Math.round(part / whole * 100)}%` : '–';

export const ACTIONS = {
  login: 'دخول', logout: 'خروج', login_failed: 'محاولة دخول فاشلة', locked: 'إيقاف الدخول 15 دقيقة',
  password_changed: 'تغيير كلمة المرور', password_reset: 'كلمة مرور مؤقتة جديدة',
  user_created: 'حساب جديد', user_changed: 'تعديل حساب', team_created: 'فريق جديد', team_changed: 'تعديل فريق', settings_changed: 'تعديل الإعدادات',
  entry_sent: 'إرسال تسجيل', entry_approved: 'اعتماد تسجيل', entry_returned: 'إعادة تسجيل', entry_corrected: 'تصحيح تسجيل معتمد',
  report_stored: 'حفظ تقرير', report_comment: 'تعليق على تقرير', reminder_sent: 'إرسال تذكير', week_archived: 'أرشفة أسبوع',
  backup_made: 'نسخة احتياطية', backup_checked: 'فحص نسخة احتياطية', backup_downloaded: 'تنزيل نسخة احتياطية', backup_restored: 'استرجاع نسخة احتياطية',
  address_blocked: 'إيقاف الدخول من جهاز أو شبكة 15 دقيقة', password_wrong: 'كلمة مرور خاطئة من داخل النظام'
};

// 1 يوم واحد, 2 يومان, 3 to 10 أيام, 11 and more يوماً.
const FORMS = {
  day: ['يوم واحد', 'يومان', 'أيام', 'يوماً'],
  entry: ['تسجيل واحد', 'تسجيلان', 'تسجيلات', 'تسجيلاً'],
  file: ['ملف واحد', 'ملفان', 'ملفات', 'ملفاً'],
  task: ['مهمة واحدة', 'مهمتان', 'مهام', 'مهمة'],
  document: ['وثيقة واحدة', 'وثيقتان', 'وثائق', 'وثيقة'],
  person: ['شخص واحد', 'شخصان', 'أشخاص', 'شخصاً']
};
export function counted(n, what) {
  const [one, two, few, many] = FORMS[what];
  if (n === 0) return `لا ${few}`;
  if (n === 1) return one;
  if (n === 2) return two;
  const rest = n % 100;
  return `${n} ${rest >= 3 && rest <= 10 ? few : many}`;
}
