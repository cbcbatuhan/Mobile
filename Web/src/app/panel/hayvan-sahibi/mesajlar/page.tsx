import { Suspense } from "react";
import { MessagesPageView } from "@/components/owner-panel/MessagesPageView";

export default function MesajlarPage() {
  return (
    <Suspense fallback={<p className="p-6 font-sans text-sm text-slate-600">Konuşmalar yükleniyor…</p>}>
      <MessagesPageView />
    </Suspense>
  );
}
