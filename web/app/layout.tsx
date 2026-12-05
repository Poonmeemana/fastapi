import type { Metadata } from "next"
import { Noto_Sans_Thai } from "next/font/google"

import "./globals.css"
import { Providers } from "@/app/providers"
import { APP_NAME, SITE_URL } from "@/lib/config"

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
})

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: APP_NAME,
    template: `%s | ${APP_NAME}`,
  },
  description: "ระบบจัดการสินค้าคงคลัง เพิ่ม แก้ไข ค้นหา และติดตามสต็อกสินค้า",
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className={`${notoSansThai.className} antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
