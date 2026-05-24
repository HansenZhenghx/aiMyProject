import Link from "next/link";
import { notFound } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getMeetingsByProject, getProject } from "@/lib/mock-data";

export default async function MeetingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: projectId } = await params;
  if (!getProject(projectId)) notFound();
  const meetings = getMeetingsByProject(projectId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">会议</h2>
          <p className="text-sm text-muted-foreground">当前项目的会议记录</p>
        </div>
        <Button disabled>新建会议（原型）</Button>
      </div>
      {meetings.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无会议</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>标题</TableHead>
              <TableHead>日期</TableHead>
              <TableHead>PDF</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {meetings.map((m) => (
              <TableRow key={m.id}>
                <TableCell className="font-medium">{m.title}</TableCell>
                <TableCell>{m.heldAt}</TableCell>
                <TableCell>
                  {m.hasPdf ? (
                    <Badge>已上传</Badge>
                  ) : (
                    <Badge variant="outline">未上传</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <Link
                    href={`/projects/${projectId}/meetings/${m.id}`}
                    className={cn(buttonVariants({ variant: "link", size: "sm" }))}
                  >
                    详情
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
