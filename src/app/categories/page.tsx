"use client";

import { useState } from "react";
import { FolderOpen, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { CategoryFormDialog } from "@/features/categories/category-form-dialog";
import { useCategories, useCategoryUsage } from "@/hooks/use-bank-data";
import {
  deleteCategory,
} from "@/database/repositories/categories-repository";
import { getErrorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/utils";
import type { Category } from "@/types";

export default function CategoriesPage() {
  const categories = useCategories();
  const usage = useCategoryUsage();
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loading = categories === undefined || usage === undefined;
  const totalUsed = categories?.filter((category) => (usage?.[category.id] ?? 0) > 0).length ?? 0;

  function openCreate() {
    setEditingCategory(null);
    setFormOpen(true);
  }

  function openEdit(category: Category) {
    setEditingCategory(category);
    setFormOpen(true);
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCategory(deleteTarget.id);
      toast.success("Kategori dihapus", { description: `"${deleteTarget.name}" telah dihapus.` });
      setDeleteTarget(null);
    } catch (cause) {
      toast.error("Kategori belum bisa dihapus", { description: getErrorMessage(cause) });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <PageHeader
        eyebrow="Ruang host"
        title="Kategori"
        description="Kelompokkan pertanyaan agar bank soal tetap teratur. Kategori yang masih dipakai tidak dapat dihapus."
        actions={
          <Button variant="gold" onClick={openCreate} data-testid="new-category">
            <Plus className="h-4 w-4" />
            Tambah Kategori
          </Button>
        }
      />

      <div className="mt-6 flex flex-wrap gap-2.5">
        <Badge variant="outline">
          {categories?.length ?? 0} kategori
        </Badge>
        <Badge variant="outline">
          {totalUsed} sedang digunakan
        </Badge>
      </div>

      {loading ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <Skeleton key={index} className="h-48 w-full" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={FolderOpen}
          title="Belum ada kategori"
          description="Mulai dengan satu kategori, misalnya Tokoh Alkitab, lalu isi bank soal di dalamnya."
          action={
            <Button variant="gold" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Buat Kategori Pertama
            </Button>
          }
        />
      ) : (
        <div className="mt-8 divide-y divide-border overflow-hidden rounded-lg border border-border">
          {categories.map((category) => {
            const questionCount = usage?.[category.id] ?? 0;
            return (
              <article
                key={category.id}
                className="flex flex-col gap-3 bg-ink-900 px-4 py-4 sm:flex-row sm:items-center"
                data-testid={`category-card-${category.id}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-paper">{category.name}</h2>
                    <Badge variant={questionCount > 0 ? "default" : "muted"}>
                      {questionCount} pertanyaan
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {category.description || "Belum ada deskripsi untuk kategori ini."}
                  </p>
                  <p className="mt-1 text-[0.7rem] text-muted-foreground">
                    Dibuat {formatDate(category.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Edit kategori ${category.name}`}
                    onClick={() => openEdit(category)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Hapus kategori ${category.name}`}
                    title={
                      questionCount > 0
                        ? "Kategori masih dipakai pertanyaan. Pindahkan atau hapus pertanyaannya dulu."
                        : "Hapus kategori"
                    }
                    disabled={questionCount > 0}
                    onClick={() => setDeleteTarget(category)}
                    className="hover:bg-red-500/15 hover:text-red-200"
                  >
                    <Trash2 />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CategoryFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingCategory(null);
        }}
        category={editingCategory}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
        title={`Hapus kategori "${deleteTarget?.name ?? ""}"?`}
        description="Kategori akan hilang dari daftar. Pertanyaan di dalamnya tidak terhapus, tetapi kategori ini hanya bisa dihapus jika sudah tidak dipakai."
        confirmLabel="Hapus Kategori"
        onConfirm={handleDelete}
        busy={deleting}
        destructive
      />
    </div>
  );
}
