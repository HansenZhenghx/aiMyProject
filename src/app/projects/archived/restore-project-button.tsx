"use client";

import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function RestoreProjectButton({
  projectId,
  projectName,
}: {
  projectId: string;
  projectName: string;
}) {
  const router = useRouter();

  const restore = async () => {
    const res = await fetch(`/api/projects/${projectId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "restore" }),
    });
    if (!res.ok) {
      toast.error("恢复失败");
      return;
    }
    toast.success(`「${projectName}」已恢复`);
    router.refresh();
  };

  return (
    <Button type="button" variant="outline" size="sm" onClick={restore}>
      恢复项目
    </Button>
  );
}
