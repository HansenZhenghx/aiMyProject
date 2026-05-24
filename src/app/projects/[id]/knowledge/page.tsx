import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getKnowledgeByProject, getProject } from "@/lib/mock-data";

export default async function KnowledgePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!getProject(id)) notFound();
  const entries = getKnowledgeByProject(id);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">项目知识库</h2>
        <p className="text-sm text-muted-foreground">仅当前项目条目</p>
      </div>
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无知识条目</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>标题</TableHead>
              <TableHead>类型</TableHead>
              <TableHead>标签</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((k) => (
              <TableRow key={k.id}>
                <TableCell className="font-medium">{k.title}</TableCell>
                <TableCell>
                  <Badge variant="outline">{k.entryType}</Badge>
                </TableCell>
                <TableCell>{k.tags.join(", ")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
