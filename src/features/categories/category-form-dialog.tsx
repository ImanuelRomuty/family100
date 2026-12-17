"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  createCategory,
  updateCategory,
} from "@/database/repositories/categories-repository";
import { getValidationMessage } from "@/lib/zod";
import type { Category } from "@/types";

interface CategoryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category: Category | null;
}

export function CategoryFormDialog({ open, onOpenChange, category }: CategoryFormDialogProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(category?.name ?? "");
    setDescription(category?.description ?? "");
    setError(null);
    setSaving(false);
  }, [open, category]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (category) {
        await updateCategory(category.id, { name, description });
        toast.success("Kategori diperbarui");
      } else {
        await createCategory({ name, description });
        toast.success("Kategori ditambahkan");
      }
      onOpenChange(false);
    } catch (cause) {
      setError(getValidationMessage(cause));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!saving) onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{category ? "Edit Kategori" : "Tambah Kategori"}</DialogTitle>
          <DialogDescription>
            Kategori membantu host menemukan pertanyaan dengan cepat saat menyusun permainan.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-500/10 p-3.5 text-sm text-red-100"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error}</p>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="category-name">Nama kategori</Label>
            <Input
              id="category-name"
              data-testid="category-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Contoh: Makanan & Minuman"
              maxLength={40}
              autoFocus
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="category-description">
              Deskripsi <span className="font-normal text-muted-foreground">(opsional)</span>
            </Label>
            <Textarea
              id="category-description"
              data-testid="category-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Ceritakan singkat isi kategori ini."
              maxLength={160}
              rows={3}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Batal
            </Button>
            <Button type="submit" variant="gold" disabled={saving} data-testid="save-category">
              {saving ? "Menyimpan..." : category ? "Simpan Perubahan" : "Simpan Kategori"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
