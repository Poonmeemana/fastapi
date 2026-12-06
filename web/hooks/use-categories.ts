"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import { categoryKeys } from "@/hooks/query-keys"
import { createCategory, fetchCategories, getErrorMessage } from "@/lib/api"

export function useCategories() {
  return useQuery({ queryKey: categoryKeys.all, queryFn: fetchCategories })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (name: string) => createCategory(name),
    onSuccess: () => {
      toast.success("เพิ่มหมวดหมู่เรียบร้อยแล้ว")
      return queryClient.invalidateQueries({ queryKey: categoryKeys.all })
    },
    onError: (err) =>
      toast.error(getErrorMessage(err, "ไม่สามารถเพิ่มหมวดหมู่ได้")),
  })
}
