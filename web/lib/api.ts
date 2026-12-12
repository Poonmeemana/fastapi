import axios, { type AxiosRequestConfig } from "axios"

import { API_URL } from "@/lib/config"
import type { ProductFormValues } from "@/lib/schemas"
import { retryWhileWaking } from "@/lib/wake"

export type Product = {
  id: number
  sku: string | null
  name: string
  description: string
  price: number
  quantity: number
  reorder_level: number
  category_id: number | null
  category_name: string | null
  supplier_id: number | null
  supplier_name: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type Category = {
  id: number
  name: string
}

export type Supplier = {
  id: number
  name: string
  phone: string | null
  email: string | null
}

export type SupplierInput = {
  name: string
  phone?: string | null
  email?: string | null
}

export type MovementType ="RECEIVE" | "ISSUE" | "ADJUST"

export type StockMovement = {
  id: number
  movement_type: MovementType
  quantity_change: number
  quantity_after: number
  reason: string | null
  created_at: string
}

export type StockChangePayload = {
  quantity: number
  reason?: string | null
}

export type StockResult = {
  quantity: number
}

export type LowStockRow = {
  id: number
  sku: string | null
  name: string
  quantity: number
  reorder_level: number
  shortage: number
  category_name: string | null
  supplier_name: string | null
}

export type CategoryValueRow = {
  category_name: string
  product_count: number
  total_units: number
  total_value: number
}

export type TopIssuedRow = {
  category_name: string
  product_id: number
  product_name: string
  units_issued: number
  rank_in_category: number
}

export type ProductInput = {
  name: string
  description: string
  price: number
  quantity: number
  sku: string | null
  reorder_level: number
  category_id: number | null
  supplier_id: number | null
}

const api = axios.create({ baseURL: API_URL })

// เฉพาะ GET ที่ลองซ้ำได้ ส่วน POST/PUT/DELETE ส่งครั้งเดียวเสมอ
function get<T>(url: string, config?: AxiosRequestConfig) {
  return retryWhileWaking(() => api.get<T>(url, config))
}

function toProductInput(values: ProductFormValues): ProductInput {
  // ช่อง SKU ว่างให้ส่งเป็น null (ค่า null ซ้ำได้ แต่สตริงว่างซ้ำไม่ได้)
  const sku = values.sku.trim() || null
  return {
    name: values.name,
    description: values.description,
    price: values.price,
    quantity: values.quantity,
    sku,
    reorder_level: values.reorder_level,
    category_id: values.category_id,
    supplier_id: values.supplier_id,
  }
}

// ---------- สินค้า ----------
export async function fetchProducts() {
  const { data } = await get<Product[]>("/products")
  return data
}

export async function createProduct(values: ProductFormValues) {
  const { data } = await api.post<Product>("/products", toProductInput(values))
  return data
}

export async function updateProduct(id: number, values: ProductFormValues) {
  const { data } = await api.put<Product>(
    `/products/${id}`,
    toProductInput(values),
  )
  return data
}

export async function deleteProduct(id: number) {
  await api.delete(`/products/${id}`)
}

// ---------- สต็อก ----------
export async function receiveStock(id: number, payload: StockChangePayload) {
  const { data } = await api.post<StockResult>(
    `/products/${id}/receive`,
    payload,
  )
  return data
}

export async function issueStock(id: number, payload: StockChangePayload) {
  const { data } = await api.post<StockResult>(
    `/products/${id}/issue`,
    payload,
  )
  return data
}

export async function fetchProductMovements(id: number) {
  const { data } = await get<StockMovement[]>(`/products/${id}/movements`)
  return data
}

// ---------- หมวดหมู่ / ผู้จัดจำหน่าย ----------
export async function fetchCategories() {
  const { data } = await get<Category[]>("/categories")
  return data
}

export async function createCategory(name: string) {
  const { data } = await api.post<Category>("/categories", { name })
  return data
}

export async function fetchSuppliers() {
  const { data } = await get<Supplier[]>("/suppliers")
  return data
}

export async function createSupplier(values: SupplierInput) {
  const { data } = await api.post<Supplier>("/suppliers", values)
  return data
}

// ---------- รายงาน ----------
export async function fetchLowStockReport() {
  const { data } = await get<LowStockRow[]>("/reports/low-stock")
  return data
}

export async function fetchValueByCategoryReport() {
  const { data } = await get<CategoryValueRow[]>(
    "/reports/value-by-category",
  )
  return data
}

export async function fetchTopIssuedReport(days: number, top: number) {
  const { data } = await get<TopIssuedRow[]>("/reports/top-issued", {
    params: { days, top },
  })
  return data
}

export function getErrorMessage(err: unknown, fallback: string) {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail
    // FastAPI validation errors (422) ส่ง detail เป็น array — ใช้ข้อความทั่วไปแทน
    if (typeof detail === "string") return detail
  }
  return fallback
}
