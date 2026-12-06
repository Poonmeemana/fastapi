"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { invalidateInventory, productKeys } from "@/hooks/query-keys"
import {
  createProduct,
  deleteProduct,
  fetchProducts,
  getErrorMessage,
  updateProduct,
} from "@/lib/api"
import type { ProductFormValues } from "@/lib/schemas"

export { productKeys }

export function useProducts() {
  return useQuery({ queryKey: productKeys.all, queryFn: fetchProducts })
}

export function useSaveProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: ProductFormValues }) =>
      id === undefined ? createProduct(values) : updateProduct(id, values),
    onSuccess: (data, variables) => {
      toast.success(
        variables.id === undefined
          ? "เพิ่มสินค้าเรียบร้อยแล้ว"
          : "บันทึกการแก้ไขเรียบร้อยแล้ว",
      )
      return invalidateInventory(queryClient, data.id)
    },
    // 409 (SKU ซ้ำ ฯลฯ) จะแสดงข้อความจาก backend
    onError: (err) => toast.error(getErrorMessage(err, "ไม่สามารถบันทึกข้อมูลได้")),
  })
}

export function useDeleteProduct() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => deleteProduct(id),
    onSuccess: (_data, id) => {
      toast.success("ลบสินค้าเรียบร้อยแล้ว")
      return invalidateInventory(queryClient, id)
    },
    onError: (err) => toast.error(getErrorMessage(err, "ไม่สามารถลบสินค้าได้")),
  })
}
