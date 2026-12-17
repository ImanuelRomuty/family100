import type { ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Kategori",
};

export default function CategoriesLayout({ children }: { children: ReactNode }) {
  return children;
}
