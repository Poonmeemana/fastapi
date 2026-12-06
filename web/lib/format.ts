const currencyFormatter = new Intl.NumberFormat("th-TH", {
  style: "currency",
  currency: "THB",
})
const integerFormatter = new Intl.NumberFormat("th-TH")
const dateTimeFormatter = new Intl.DateTimeFormat("th-TH", {
  timeZone: "Asia/Bangkok",
  dateStyle: "medium",
  timeStyle: "short",
})

export const formatCurrency = (value: number) => currencyFormatter.format(value)
export const formatInteger = (value: number) => integerFormatter.format(value)

/** แสดงจำนวนพร้อมเครื่องหมาย เช่น +5 / -3 */
export const formatSignedInteger = (value: number) =>
  value > 0 ? `+${formatInteger(value)}` : formatInteger(value)

const HAS_TIMEZONE = /([zZ]|[+-]\d{2}:?\d{2})$/

/**
 * Backend ส่งเวลาเป็น UTC แต่ไม่มี timezone ต่อท้าย (เช่น "2026-12-05T17:01:44")
 * จึงต้องเติม "Z" ก่อน parse ไม่อย่างนั้น browser จะตีความเป็นเวลาท้องถิ่น
 */
export function parseUtc(value: string) {
  return new Date(HAS_TIMEZONE.test(value) ? value : `${value}Z`)
}

/** แสดงเวลาเป็นเวลาไทย (Asia/Bangkok) */
export function formatDateTime(value: string) {
  const date = parseUtc(value)
  return Number.isNaN(date.getTime()) ? value : dateTimeFormatter.format(date)
}
