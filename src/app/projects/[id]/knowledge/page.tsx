import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { mockKnowledge } from "@/lib/mock-data";

export default function KnowledgePage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">项目知识库</h2>
        <p className="text-sm text-muted-foreground">
          会议抽取与手动条目；可关联 Obsidian
        </p>
      </div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>标题</TableHead>
            <TableHead>类型</TableHead>
            <TableHead>标签</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {mockKnowledge.map((k) => (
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
    </div>
  );
}
