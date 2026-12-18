const VN_TZ = 'Asia/Ho_Chi_Minh';

/** Giờ nhận/trả mặc định (VN) — gửi kèm pickupTime/returnTime khi checkout. */
export const DEFAULT_PICKUP_TIME = '08:00';
export const DEFAULT_RETURN_TIME = '21:30';

/** YYYY-MM-DD theo lịch Việt Nam. */
export function ymdInVn(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: VN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Tạo Date đúng giờ theo múi giờ Việt Nam (UTC+7).
 * Ví dụ: atHourInVn(date, 12) → 12:00 ngày đó (VN).
 */
export function atHourInVn(date: Date | string, hour: number, minute = 0): Date {
  const ymd =
    typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? date
      : ymdInVn(typeof date === 'string' ? new Date(date) : date);
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return new Date(`${ymd}T${hh}:${mm}:00+07:00`);
}

/**
 * Ngày lịch VN → ISO midnight UTC (giống admin):
 * `2026-08-07` → `2026-08-07T00:00:00.000Z`
 * Giờ nhận/trả lưu riêng ở pickupTime/returnTime (DEFAULT_PICKUP_TIME / DEFAULT_RETURN_TIME).
 */
export function toUtcMidnightIsoFromVnDate(date: Date | string): string {
  const ymd =
    typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)
      ? date.slice(0, 10)
      : ymdInVn(typeof date === 'string' ? new Date(date) : date);
  return `${ymd}T00:00:00.000Z`;
}

/** Cộng N ngày vào YYYY-MM-DD (lịch civil). */
export function addDaysToYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/** Khoảng xem lịch thuê: đầu tháng hiện tại (VN) → +12 tháng. */
export function defaultRentalCalendarQueryRange(): { fromDate: string; toDate: string } {
  const todayYmd = ymdInVn();
  const [y, m] = todayYmd.split('-').map(Number);
  const fromDate = `${y}-${String(m).padStart(2, '0')}-01`;
  const endYear = m + 12 > 12 ? y + 1 : y;
  const endMonth = ((m + 12 - 1) % 12) + 1;
  const lastDay = new Date(endYear, endMonth, 0).getDate();
  const toDate = `${endYear}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  return { fromDate, toDate };
}

/** Ngày trả được giao cho khách khác, trừ khi nhận và trả cùng ngày. */
export function hasRentalConflict(start: string, end: string, unavailable: Iterable<string>): boolean {
  for (const day of unavailable) {
    if (day === start || (day > start && day < end)) return true;
  }
  return false;
}
