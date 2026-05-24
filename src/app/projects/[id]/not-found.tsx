import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function ProjectNotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-12 text-center">
      <h2 className="text-xl font-semibold">项目不存在</h2>
      <p className="text-sm text-muted-foreground">
        链接可能来自早期原型（如 <code>proj-demo</code>），或项目已被删除。请从「全部项目」重新进入。
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/projects" className={cn(buttonVariants())}>
          全部项目
        </Link>
        <Link href="/inbox" className={cn(buttonVariants({ variant: "outline" }))}>
          提案收件箱
        </Link>
      </div>
    </div>
  );
}
