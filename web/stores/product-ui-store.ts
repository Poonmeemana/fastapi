import { create } from "zustand"

import type { Product } from "@/lib/api"

/**
 * เก็บ state ฝั่ง UI ที่หลายคอมโพเนนต์ต้องใช้ร่วมกัน
 * เช่น ปุ่มในแถวของตารางต้องเปิด Dialog ที่อยู่คนละคอมโพเนนต์
 * (ข้อมูลสินค้าจาก API อยู่ใน TanStack Query ไม่ได้เก็บที่นี่)
 */
type ProductUiState = {
  search: string
  setSearch: (value: string) => void

  formOpen: boolean
  formKey: number
  editing: Product | null
  openCreate: () => void
  openEdit: (product: Product) => void
  closeForm: () => void

  deleteOpen: boolean
  deleting: Product | null
  askDelete: (product: Product) => void
  closeDelete: () => void

  stockOpen: boolean
  stockKey: number
  stockMode: StockMode
  stockProduct: Product | null
  openStock: (product: Product, mode: StockMode) => void
  closeStock: () => void

  historyOpen: boolean
  historyProduct: Product | null
  openHistory: (product: Product) => void
  closeHistory: () => void
}

export type StockMode = "receive" | "issue"

export const useProductUiStore = create<ProductUiState>()((set) => ({
  search: "",
  setSearch: (search) => set({ search }),

  formOpen: false,
  formKey: 0,
  editing: null,
  openCreate: () =>
    set((s) => ({ formOpen: true, editing: null, formKey: s.formKey + 1 })),
  openEdit: (product) =>
    set((s) => ({ formOpen: true, editing: product, formKey: s.formKey + 1 })),
  closeForm: () => set({ formOpen: false }),

  deleteOpen: false,
  deleting: null,
  askDelete: (product) => set({ deleting: product, deleteOpen: true }),
  closeDelete: () => set({ deleteOpen: false }),

  stockOpen: false,
  stockKey: 0,
  stockMode: "receive",
  stockProduct: null,
  openStock: (product, mode) =>
    set((s) => ({
      stockOpen: true,
      stockMode: mode,
      stockProduct: product,
      stockKey: s.stockKey + 1,
    })),
  closeStock: () => set({ stockOpen: false }),

  historyOpen: false,
  historyProduct: null,
  openHistory: (product) => set({ historyOpen: true, historyProduct: product }),
  closeHistory: () => set({ historyOpen: false }),
}))
