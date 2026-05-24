import { Suspense } from "react";
import { PreviewClient } from "./preview-client";

export default function SharePreviewPage() {
  return (
    <Suspense fallback={<p className="p-6 text-center text-sm">加载中…</p>}>
      <PreviewClient />
    </Suspense>
  );
}
