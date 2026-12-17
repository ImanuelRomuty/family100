import type { ReactNode } from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bank Soal",
};

export default function QuestionsLayout({ children }: { children: ReactNode }) {
  return children;
}
