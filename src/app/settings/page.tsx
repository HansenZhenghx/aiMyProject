import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">设置</h2>
        <p className="text-muted-foreground">集成配置（原型不持久化）</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">LLM</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="openai">OpenAI API Key</Label>
            <Input id="openai" type="password" placeholder="sk-..." />
          </div>
          <div className="space-y-2">
            <Label htmlFor="base">Base URL（可选，Ollama）</Label>
            <Input id="base" placeholder="http://localhost:11434/v1" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Obsidian</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="vault">Vault 绝对路径</Label>
          <Input id="vault" placeholder="/Users/you/Documents/ObsidianVault" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">飞书</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label htmlFor="feishu">Incoming Webhook URL</Label>
          <Input id="feishu" type="url" placeholder="https://open.feishu.cn/..." />
        </CardContent>
      </Card>
      <Button disabled className="w-full">
        保存（原型未接入）
      </Button>
    </div>
  );
}
