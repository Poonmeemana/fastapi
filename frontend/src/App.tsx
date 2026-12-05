import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import axios from "axios";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Boxes,
  Coins,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Toaster } from "@/components/ui/sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

/* ---------- ตั้งค่า ---------- */
const APP_NAME = "ระบบจัดการสินค้าคงคลัง"; // เปลี่ยนเป็นชื่อระบบของคุณ
const LOW_STOCK_THRESHOLD = 5; // จำนวนต่ำกว่าค่านี้ถือว่าสินค้าใกล้หมด

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:8000",
});

const currency = new Intl.NumberFormat("th-TH", {
  style: "currency",
  currency: "THB",
});
const integer = new Intl.NumberFormat("th-TH");

/* ---------- ชนิดข้อมูล ---------- */
type Product = {
  id: number;
  name: string;
  description: string;
  price: number;
  quantity: number;
};
type ProductInput = Omit<Product, "id">;
type SortKey = "id" | "name" | "price" | "quantity";

function errorMessage(err: unknown, fallback: string) {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }
  return fallback;
}

/* ---------- ฟอร์มเพิ่ม/แก้ไข ---------- */
function ProductForm({
  product,
  saving,
  onCancel,
  onSubmit,
}: {
  product: Product | null;
  saving: boolean;
  onCancel: () => void;
  onSubmit: (values: ProductInput) => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [quantity, setQuantity] = useState(
    product ? String(product.quantity) : "",
  );

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit({
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      quantity: Number(quantity),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">ชื่อสินค้า</Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">รายละเอียด</Label>
        <Input
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="price">ราคา (บาท)</Label>
          <Input
            id="price"
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="quantity">จำนวน</Label>
          <Input
            id="quantity"
            type="number"
            min="0"
            step="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            required
          />
        </div>
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={saving}
        >
          ยกเลิก
        </Button>
        <Button type="submit" disabled={saving}>
          {saving && <LoaderCircle className="animate-spin" />}
          {product ? "บันทึกการแก้ไข" : "เพิ่มสินค้า"}
        </Button>
      </DialogFooter>
    </form>
  );
}

/* ---------- การ์ดสรุป ---------- */
function SummaryCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          {icon}
        </div>
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="text-2xl font-semibold tracking-tight">{value}</p>
        </div>
      </CardContent>
    </Card>
  );
}

/* ---------- หน้าหลัก ---------- */
export default function App() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("id");
  const [sortAsc, setSortAsc] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<Product | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Product[]>("/products");
      setProducts(data);
    } catch {
      toast.error(
        "ไม่สามารถโหลดข้อมูลสินค้าได้ กรุณาตรวจสอบว่า Backend ทำงานอยู่",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  const summary = useMemo(
    () => ({
      count: products.length,
      value: products.reduce((sum, p) => sum + p.price * p.quantity, 0),
      low: products.filter((p) => p.quantity < LOW_STOCK_THRESHOLD).length,
    }),
    [products],
  );

  const visibleProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = q
      ? products.filter(
          (p) =>
            String(p.id).includes(q) ||
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q),
        )
      : [...products];

    filtered.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      const result =
        typeof av === "string" && typeof bv === "string"
          ? av.localeCompare(bv, "th")
          : Number(av) - Number(bv);
      return sortAsc ? result : -result;
    });
    return filtered;
  }, [products, search, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (key === sortKey) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditing(product);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  const handleSave = async (values: ProductInput) => {
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/products/${editing.id}`, values);
        toast.success("บันทึกการแก้ไขเรียบร้อยแล้ว");
      } else {
        await api.post("/products", values);
        toast.success("เพิ่มสินค้าเรียบร้อยแล้ว");
      }
      setFormOpen(false);
      await fetchProducts();
    } catch (err) {
      toast.error(errorMessage(err, "ไม่สามารถบันทึกข้อมูลได้"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      await api.delete(`/products/${deleting.id}`);
      toast.success("ลบสินค้าเรียบร้อยแล้ว");
      setDeleting(null);
      await fetchProducts();
    } catch (err) {
      toast.error(errorMessage(err, "ไม่สามารถลบสินค้าได้"));
    } finally {
      setDeletingBusy(false);
    }
  };

  const SortHead = ({
    label,
    field,
    className,
  }: {
    label: string;
    field: SortKey;
    className?: string;
  }) => {
    const Icon =
      sortKey !== field ? ArrowUpDown : sortAsc ? ArrowUp : ArrowDown;
    return (
      <TableHead className={className}>
        <button
          type="button"
          onClick={() => toggleSort(field)}
          className="inline-flex items-center gap-1 font-medium hover:text-foreground"
        >
          {label}
          <Icon className="size-3.5 text-muted-foreground" />
        </button>
      </TableHead>
    );
  };

  return (
    <div className="min-h-screen bg-muted/40">
      <Toaster richColors position="top-right" />

      {/* Header */}
      <header className="border-b bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Package className="size-5" />
            </div>
            <h1 className="text-lg font-semibold tracking-tight">{APP_NAME}</h1>
          </div>
          <Button
            variant="outline"
            onClick={() => void fetchProducts()}
            disabled={loading}
          >
            <RefreshCw className={loading ? "animate-spin" : ""} />
            รีเฟรช
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {/* Summary */}
        <div className="grid gap-4 sm:grid-cols-3">
          <SummaryCard
            icon={<Boxes className="size-5" />}
            label="สินค้าทั้งหมด"
            value={`${integer.format(summary.count)} รายการ`}
          />
          <SummaryCard
            icon={<Coins className="size-5" />}
            label="มูลค่าสต็อกรวม"
            value={currency.format(summary.value)}
          />
          <SummaryCard
            icon={<TriangleAlert className="size-5" />}
            label={`สินค้าใกล้หมด (< ${LOW_STOCK_THRESHOLD})`}
            value={`${integer.format(summary.low)} รายการ`}
          />
        </div>

        {/* Table */}
        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="ค้นหาด้วยรหัส ชื่อ หรือรายละเอียด"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Button onClick={openCreate}>
                <Plus />
                เพิ่มสินค้า
              </Button>
            </div>

            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortHead label="รหัส" field="id" className="w-20" />
                    <SortHead label="ชื่อสินค้า" field="name" />
                    <TableHead>รายละเอียด</TableHead>
                    <SortHead
                      label="ราคา"
                      field="price"
                      className="text-right"
                    />
                    <SortHead
                      label="จำนวน"
                      field="quantity"
                      className="text-right"
                    />
                    <TableHead className="w-28 text-right">จัดการ</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading && products.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={6}
                        className="h-32 text-center text-muted-foreground"
                      >
                        กำลังโหลดข้อมูล...
                      </TableCell>
                    </TableRow>
                  ) : visibleProducts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-40 text-center">
                        <div className="flex flex-col items-center gap-2 text-muted-foreground">
                          <Package className="size-8" />
                          <p>
                            {search ? "ไม่พบสินค้าที่ค้นหา" : "ยังไม่มีสินค้า"}
                          </p>
                          {!search && (
                            <Button size="sm" onClick={openCreate}>
                              <Plus />
                              เพิ่มสินค้าแรก
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    visibleProducts.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="text-muted-foreground">
                          {p.id}
                        </TableCell>
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell
                          className="max-w-xs truncate text-muted-foreground"
                          title={p.description}
                        >
                          {p.description || "-"}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {currency.format(p.price)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Badge
                            variant={
                              p.quantity < LOW_STOCK_THRESHOLD
                                ? "destructive"
                                : "secondary"
                            }
                          >
                            {integer.format(p.quantity)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`แก้ไข ${p.name}`}
                              onClick={() => openEdit(p)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`ลบ ${p.name}`}
                              onClick={() => setDeleting(p)}
                            >
                              <Trash2 className="text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </main>

      {/* Dialog เพิ่ม/แก้ไข */}
      <Dialog
        open={formOpen}
        onOpenChange={(open) => !saving && setFormOpen(open)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editing ? "แก้ไขสินค้า" : "เพิ่มสินค้าใหม่"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? `รหัสสินค้า ${editing.id}`
                : "กรอกข้อมูลสินค้าที่ต้องการเพิ่มเข้าระบบ"}
            </DialogDescription>
          </DialogHeader>
          <ProductForm
            key={formKey}
            product={editing}
            saving={saving}
            onCancel={() => setFormOpen(false)}
            onSubmit={(values) => void handleSave(values)}
          />
        </DialogContent>
      </Dialog>

      {/* ยืนยันการลบ */}
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && !deletingBusy && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>ยืนยันการลบสินค้า</AlertDialogTitle>
            <AlertDialogDescription>
              ต้องการลบ “{deleting?.name}” ใช่หรือไม่ การลบไม่สามารถย้อนกลับได้
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleting(null)}
              disabled={deletingBusy}
            >
              ยกเลิก
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleDelete()}
              disabled={deletingBusy}
            >
              {deletingBusy && <LoaderCircle className="animate-spin" />}
              ลบสินค้า
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
