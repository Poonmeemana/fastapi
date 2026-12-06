"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { reportKeys } from "@/hooks/query-keys"
import {
  fetchLowStockReport,
  fetchTopIssuedReport,
  fetchValueByCategoryReport,
} from "@/lib/api"

export function useLowStockReport() {
  return useQuery({ queryKey: reportKeys.lowStock, queryFn: fetchLowStockReport })
}

export function useValueByCategoryReport() {
  return useQuery({
    queryKey: reportKeys.valueByCategory,
    queryFn: fetchValueByCategoryReport,
  })
}

export function useTopIssuedReport(days: number, top: number) {
  return useQuery({
    queryKey: reportKeys.topIssued(days, top),
    queryFn: () => fetchTopIssuedReport(days, top),
    // คงตารางเดิมไว้ระหว่างโหลดช่วงเวลาใหม่ ไม่ให้กระพริบ
    placeholderData: keepPreviousData,
  })
}
