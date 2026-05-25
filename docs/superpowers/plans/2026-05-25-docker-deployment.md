# Docker 本地生产环境部署 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 ai-pm Next.js 应用以生产模式运行在本机 Docker 中，数据通过 named volumes 持久化，并提供一次性数据迁移脚本。

**Architecture:** 三阶段多阶段构建（deps → builder → runner），runner 阶段以非 root 用户运行 `next start`，启动前自动执行 drizzle 数据库迁移。三个 named volumes（`ai-pm-data`、`ai-pm-storage`、`ai-pm-obsidian`）分别挂载数据库、文件存储和 Obsidian Vault 内容。

**Tech Stack:** Node 20 Alpine、Next.js 16、better-sqlite3（原生模块）、drizzle-kit（迁移）、Docker Compose v2

---

## 文件结构

| 路径 | 操作 | 说明 |
|---|---|---|
| `.dockerignore` | 新建 | 排除不打进镜像的文件 |
| `Dockerfile` | 新建 | 三阶段构建，runner 以 nextjs 用户运行 |
| `docker-compose.yml` | 新建 | 服务定义 + named volumes |
| `scripts/migrate-to-docker.sh` | 新建 | 一次性数据迁移脚本 |

---

## Task 1：创建 `.dockerignore`

**Files:**
- Create: `.dockerignore`

- [ ] **Step 1: 创建文件**

```
node_modules
.next
data
storage
local.db
*.db
*.db-shm
*.db-wal
:memory:-shm
:memory:-wal
.env.local
.env
docs
tests
.git
.gitignore
tsconfig.tsbuildinfo
```

写入路径：`.dockerignore`（项目根目录）

- [ ] **Step 2: 验证排除规则正确**

```bash
docker build --dry-run . 2>/dev/null || \
  echo "提示：.dockerignore 生效需要在 docker build 时验证"
# 直接检查文件存在即可
ls -la .dockerignore
```

预期：文件存在，无报错。

- [ ] **Step 3: Commit**

```bash
git add .dockerignore
git commit -m "chore: add .dockerignore for Docker build"
```

---

## Task 2：创建 `Dockerfile`

**Files:**
- Create: `Dockerfile`

**背景：** `better-sqlite3` 是原生 Node 模块，编译需要 `python3 make g++`；`next.config.ts` 中 `serverExternalPackages` 包含 `better-sqlite3`、`pdf-parse`、`pdfjs-dist`，这三个包不被 bundle，runner 阶段必须保留完整 `node_modules`。启动时先执行 `npm run db:migrate`（drizzle-kit migrate）再启动 Next.js。

- [ ] **Step 1: 创建 Dockerfile**

```dockerfile
# Stage 1: 安装依赖（含原生模块编译工具）
FROM node:20-alpine AS deps
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Stage 2: 构建
FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# Stage 3: 运行时
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# 创建非 root 用户
RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

# 创建挂载目录并设置权限（named volume 首次挂载时继承此权限）
RUN mkdir -p /app/data /app/storage /app/obsidian \
 && chown -R nextjs:nodejs /app/data /app/storage /app/obsidian

# 复制构建产物和运行时所需文件
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nextjs:nodejs /app/package.json ./package.json
COPY --from=builder --chown=nextjs:nodejs /app/drizzle ./drizzle
COPY --from=builder --chown=nextjs:nodejs /app/drizzle.config.ts ./drizzle.config.ts

USER nextjs
EXPOSE 3000
ENV PORT=3000

# 启动前执行数据库迁移
CMD ["sh", "-c", "npm run db:migrate && npm run start"]
```

写入路径：`Dockerfile`（项目根目录）

- [ ] **Step 2: 验证构建成功**

```bash
docker build -t ai-pm:test .
```

预期：输出以 `Successfully built` 或 `writing image sha256:...` 结尾，exit code 0。

常见报错处理：
- `better-sqlite3` 编译失败 → 检查 Stage 1 的 `apk add` 是否包含 `python3 make g++`
- `Cannot find module` → 检查 `COPY node_modules` 步骤是否在 runner stage

- [ ] **Step 3: 验证镜像内文件结构**

```bash
docker run --rm ai-pm:test ls -la /app
```

预期：看到 `.next/`、`node_modules/`、`drizzle/`、`package.json`，以及空的 `data/`、`storage/`、`obsidian/` 目录。

- [ ] **Step 4: 清理测试镜像**

```bash
docker rmi ai-pm:test
```

- [ ] **Step 5: Commit**

```bash
git add Dockerfile
git commit -m "chore: add multi-stage Dockerfile for production build"
```

---

## Task 3：创建 `docker-compose.yml`

**Files:**
- Create: `docker-compose.yml`

**注意：** `env_file: .env.local` 读取现有环境变量，`environment` 块中的值覆盖路径类变量，确保容器内路径正确。若 `LLM_BASE_URL` 在 `.env.local` 中指向 `localhost:xxxx`，需手动改为 `http://host.docker.internal:xxxx`。

- [ ] **Step 1: 创建 docker-compose.yml**

```yaml
services:
  ai-pm:
    build: .
    ports:
      - "3000:3000"
    restart: unless-stopped
    env_file: .env.local
    environment:
      DATABASE_URL: "file:./data/pm.db"
      STORAGE_PATH: "./storage"
      OBSIDIAN_VAULT_PATH: "/app/obsidian"
    volumes:
      - ai-pm-data:/app/data
      - ai-pm-storage:/app/storage
      - ai-pm-obsidian:/app/obsidian

volumes:
  ai-pm-data:
  ai-pm-storage:
  ai-pm-obsidian:
```

写入路径：`docker-compose.yml`（项目根目录）

- [ ] **Step 2: 检查 `.env.local` 中的 LLM_BASE_URL**

```bash
grep LLM_BASE_URL .env.local
```

如果输出包含 `localhost`，将其改为：
```
LLM_BASE_URL=http://host.docker.internal:<原端口号>
```

例如原来是 `http://localhost:11434/v1`，改为 `http://host.docker.internal:11434/v1`。

- [ ] **Step 3: 验证 compose 配置语法**

```bash
docker compose config
```

预期：输出展开后的完整 compose 配置，无 `ERROR` 字样。

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml
git commit -m "chore: add docker-compose.yml with named volumes"
```

---

## Task 4：创建数据迁移脚本

**Files:**
- Create: `scripts/migrate-to-docker.sh`

- [ ] **Step 1: 创建迁移脚本**

```bash
#!/usr/bin/env bash
set -euo pipefail

# 颜色输出
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

info()  { echo -e "${GREEN}[INFO]${NC}  $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*"; exit 1; }

# ── 前置检查 ────────────────────────────────────────────────────────────────

info "检查 Docker 运行状态..."
docker info > /dev/null 2>&1 || error "Docker 未运行，请先启动 Docker Desktop"

info "检查 named volumes 是否存在（需先执行 docker compose up -d --build）..."
docker volume inspect ai-pm-data > /dev/null 2>&1 || \
  error "Volume ai-pm-data 不存在。请先运行: docker compose up -d --build"
docker volume inspect ai-pm-storage > /dev/null 2>&1 || \
  error "Volume ai-pm-storage 不存在。请先运行: docker compose up -d --build"
docker volume inspect ai-pm-obsidian > /dev/null 2>&1 || \
  error "Volume ai-pm-obsidian 不存在。请先运行: docker compose up -d --build"

# ── 迁移 data/ (SQLite) ───────────────────────────────────────────────────

info "迁移 data/ 目录到 ai-pm-data volume..."
if [ ! -d "./data" ] || [ -z "$(ls -A ./data 2>/dev/null)" ]; then
  warn "本机 ./data 目录为空，跳过数据库迁移（容器首次启动时会自动创建空库）"
else
  docker run --rm \
    -v "$(pwd)/data:/source:ro" \
    -v "ai-pm-data:/dest" \
    alpine sh -c "cp -rp /source/. /dest/ && echo 'data 迁移完成'"
  info "data/ 迁移成功"
fi

# ── 迁移 storage/ ─────────────────────────────────────────────────────────

info "迁移 storage/ 目录到 ai-pm-storage volume..."
if [ ! -d "./storage" ] || [ -z "$(ls -A ./storage 2>/dev/null)" ]; then
  warn "本机 ./storage 目录为空，跳过"
else
  docker run --rm \
    -v "$(pwd)/storage:/source:ro" \
    -v "ai-pm-storage:/dest" \
    alpine sh -c "cp -rp /source/. /dest/ && echo 'storage 迁移完成'"
  info "storage/ 迁移成功"
fi

# ── 迁移 Obsidian Vault ───────────────────────────────────────────────────

echo ""
echo -n "请输入本机 Obsidian Vault 的完整路径（留空跳过）: "
read -r VAULT_PATH

if [ -z "$VAULT_PATH" ]; then
  warn "跳过 Obsidian Vault 迁移"
elif [ ! -d "$VAULT_PATH" ]; then
  warn "路径不存在: $VAULT_PATH，跳过 Obsidian Vault 迁移"
else
  info "迁移 Obsidian Vault: $VAULT_PATH → ai-pm-obsidian volume..."
  docker run --rm \
    -v "${VAULT_PATH}:/source:ro" \
    -v "ai-pm-obsidian:/dest" \
    alpine sh -c "cp -rp /source/. /dest/ && echo 'obsidian 迁移完成'"
  info "Obsidian Vault 迁移成功"
fi

# ── 验证结果 ──────────────────────────────────────────────────────────────

echo ""
info "验证迁移结果..."

DATA_COUNT=$(docker run --rm -v ai-pm-data:/data alpine sh -c "find /data -type f | wc -l" 2>/dev/null || echo 0)
STORAGE_COUNT=$(docker run --rm -v ai-pm-storage:/storage alpine sh -c "find /storage -type f | wc -l" 2>/dev/null || echo 0)
OBSIDIAN_COUNT=$(docker run --rm -v ai-pm-obsidian:/obsidian alpine sh -c "find /obsidian -type f | wc -l" 2>/dev/null || echo 0)

echo ""
echo "  ai-pm-data    : ${DATA_COUNT} 个文件"
echo "  ai-pm-storage : ${STORAGE_COUNT} 个文件"
echo "  ai-pm-obsidian: ${OBSIDIAN_COUNT} 个文件"
echo ""
info "迁移完成！访问应用: http://localhost:3000"
```

写入路径：`scripts/migrate-to-docker.sh`

- [ ] **Step 2: 添加可执行权限**

```bash
chmod +x scripts/migrate-to-docker.sh
```

- [ ] **Step 3: 验证脚本语法**

```bash
bash -n scripts/migrate-to-docker.sh
```

预期：无输出，exit code 0（语法正确）。

- [ ] **Step 4: Commit**

```bash
git add scripts/migrate-to-docker.sh
git commit -m "chore: add one-time data migration script for Docker volumes"
```

---

## Task 5：端到端构建与冒烟测试

**Files:** 无新增文件，验证步骤。

- [ ] **Step 1: 确认 .env.local 存在且包含必要字段**

```bash
grep -E "OPENAI_API_KEY|LLM_BASE_URL|SETTINGS_ENCRYPTION_KEY" .env.local
```

预期：`SETTINGS_ENCRYPTION_KEY` 有值（至少 32 字符），`OPENAI_API_KEY` 有值或留空（取决于你的代理配置）。

- [ ] **Step 2: 首次构建并启动容器（创建 named volumes）**

```bash
docker compose up -d --build
```

预期：输出含 `Network myproject_default Created`、`Volume "ai-pm-data" Created` 等，最后 `Container myproject-ai-pm-1 Started`。

构建时间约 2-5 分钟（首次需编译 better-sqlite3 和 next build）。

- [ ] **Step 3: 查看启动日志，确认迁移和服务正常**

```bash
docker compose logs -f ai-pm
```

等待看到类似：
```
Running migrations...
Migrations applied
  ▲ Next.js 16.x.x
  - Local: http://localhost:3000
  ✓ Ready
```

按 Ctrl+C 退出 log 追踪。如果看到 `Error` 字样，执行 `docker compose down` 后根据错误排查。

- [ ] **Step 4: 访问应用确认响应**

```bash
curl -s -o /dev/null -w "%{http_code}" http://localhost:3000
```

预期：`200`（或 `307` 重定向也正常）。

- [ ] **Step 5: 执行数据迁移**

```bash
bash scripts/migrate-to-docker.sh
```

按提示输入 Obsidian Vault 路径（或留空跳过）。

预期：最终输出 `迁移完成！访问应用: http://localhost:3000`，各 volume 文件数与本机一致。

- [ ] **Step 6: 重启容器验证数据持久化**

```bash
docker compose down && docker compose up -d
docker compose logs ai-pm | grep -E "Ready|Error"
```

预期：看到 `✓ Ready`，无 Error。

- [ ] **Step 7: 验证数据库数据完整（可选）**

```bash
# 进入容器查询数据库记录数
docker compose exec ai-pm sh -c \
  "node -e \"const db = require('better-sqlite3')('./data/pm.db'); console.log('projects:', db.prepare('SELECT COUNT(*) as c FROM projects').get().c);\""
```

预期：输出项目数量与迁移前本机一致。

---

## 日常操作速查

```bash
# 启动
docker compose up -d

# 停止
docker compose down

# 查看日志
docker compose logs -f ai-pm

# 重新构建（代码更新后）
docker compose up -d --build

# 更新 Obsidian Vault 内容
docker cp /path/to/vault/. $(docker compose ps -q ai-pm):/app/obsidian/

# 备份数据库
docker run --rm -v ai-pm-data:/data -v "$(pwd):/backup" alpine \
  cp /data/pm.db /backup/pm.db.backup
```
