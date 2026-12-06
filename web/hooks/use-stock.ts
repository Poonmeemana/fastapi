"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { invalidateInventory, movementKeys, productKeys } from "@/hooks/query-keys"
import {
  fetchProductMovements,
  getErrorMessage,
  issueStock,
  receiveStock,
} from "@/lib/api"
import type { StockChangePayload } from "@/lib/api"

type StockVariables = { id: number; payload: StockChangePayload }

function useStockMutation(
  mutationFn: (v: StockVariables) => Promise<unknown>,
  successMessage: string,
  errorFallback: string,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (_data, { id }) => {
      toast.success(successMessage)
      return invalidateInventory(queryClient, id)
    },
    onError: (err) => {
      toast.error(getErrorMessage(err, errorFallback))
      // เช่น 409 สต็อกไม่พอ: อาจมีคนอื่นแก้สต็อกไปแล้ว ให้โหลดยอดล่าสุด
      return queryClient.invalidateQueries({ queryKey: productKeys.all })
    },
  })
}

export function useReceiveStock() {
  return useStockMutation(
    ({ id, payload }) => receiveStock(id, payload),
    "รับสินค้าเข้าเรียบร้อยแล้ว",
    "ไม่สามารถรับสินค้าเข้าได้",
  )
}

export function useIssueStock() {
  return useStockMutation(
    ({ id, payload }) => issueStock(id, payload),
    "จ่ายสินค้าออกเรียบร้อยแล้ว",
    "ไม่สามารถจ่ายสินค้าออกได้",
  )
}

export function useProductMovements(productId: number, enabled = true) {
  return useQuery({
    queryKey: movementKeys.list(productId),
    queryFn: () => fetchProductMovements(productId),
    enabled: enabled && productId > 0,
  })
}
