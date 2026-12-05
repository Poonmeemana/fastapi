const currencyFormatter = new Intl.NumberFormat("th-TH", {
  style: "currency",
  currency: "THB",
})
const integerFormatter = new Intl.NumberFormat("th-TH")

export const formatCurrency = (value: number) => currencyFormatter.format(value)
export const formatInteger = (value: number) => integerFormatter.format(value)
