import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getDb } from "@/lib/db/client";
import { ensureDbReady } from "@/lib/db/init";
import { KnowledgeService } from "@/lib/domain/knowledge-service";
import { requireProject } from "@/lib/data/server";

export default async function KnowledgePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await requireProject(id);
  await ensureDbReady();
  const entries = await new KnowledgeService(getDb()).listByProject(id);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">项目知识库</h2>
        <p className="text-sm text-muted-foreground">
          来自提案应用与后续会议抽取（数据库）
        </p>
      </div>
      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          暂无条目。应用含 knowledge/decision/risk 的提案后会出现在此。
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>标题</TableHead>
              <TableHead>类型</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {entries.map((k) => (
              <TableRow key={k.id}>
                <TableCell className="font-medium">{k.title}</TableCell>
                <TableCell>
                  <Badge variant="outline">{k.entryType}</Badge>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
