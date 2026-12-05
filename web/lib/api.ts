import axios from "axios"

import { API_URL } from "@/lib/config"
import type { ProductFormValues } from "@/lib/schemas"

export type Product = {
  id: number
  name: string
  description: string
  price: number
  quantity: number
}

const api = axios.create({ baseURL: API_URL })

export async function fetchProducts() {
  const { data } = await api.get<Product[]>("/products")
  return data
}

export async function createProduct(values: ProductFormValues) {
  const { data } = await api.post<Product>("/products", values)
  return data
}

export async function updateProduct(id: number, values: ProductFormValues) {
  const { data } = await api.put<Product>(`/products/${id}`, values)
  return data
}

export async function deleteProduct(id: number) {
  await api.delete(`/products/${id}`)
}

export function getErrorMessage(err: unknown, fallback: string) {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail
    if (typeof detail === "string") return detail
  }
  return fallback
}
