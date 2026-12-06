"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { supplierKeys } from "@/hooks/query-keys"
import {
  createSupplier,
  fetchSuppliers,
  getErrorMessage,
  type SupplierInput,
} from "@/lib/api"

export function useSuppliers() {
  return useQuery({ queryKey: supplierKeys.all, queryFn: fetchSuppliers })
}

export function useCreateSupplier() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values: SupplierInput) => createSupplier(values),
    onSuccess: () => {
      toast.success("เพิ่มผู้จำหน่ายเรียบร้อยแล้ว")
      return queryClient.invalidateQueries({ queryKey: supplierKeys.all })
    },
    onError: (err) =>
      toast.error(getErrorMessage(err, "ไม่สามารถเพิ่มผู้จำหน่ายได้")),
  })
}
