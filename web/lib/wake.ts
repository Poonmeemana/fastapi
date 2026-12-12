import axios from "axios"

const WAIT_LIMIT_MS = 120_000
const RETRY_DELAY_MS = 5_000

/** ติดต่อ API ไม่ได้ หรือ API/ฐานข้อมูลยังไม่พร้อม (โฮสต์ฟรีจะหลับเมื่อไม่มีคนใช้) */
export function isWakingError(err: unknown) {
  if (!axios.isAxiosError(err)) return false
  const status = err.response?.status
  return status === undefined || [502, 503, 504].includes(status)
}

/**
 * ลองซ้ำทุก 5 วินาทีจนกว่า API จะตื่น (สูงสุดประมาณ 2 นาที)
 * ใช้กับ GET เท่านั้น ถ้าใช้กับการรับ/จ่ายสต็อก รายการอาจถูกบันทึกซ้ำ
 */
export async function retryWhileWaking<T>(run: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + WAIT_LIMIT_MS
  for (;;) {
    try {
      return await run()
    } catch (err) {
      if (!isWakingError(err) || Date.now() + RETRY_DELAY_MS > deadline) throw err
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
    }
  }
}
