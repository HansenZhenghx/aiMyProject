# Docker 本地生产环境部署设计

**日期：** 2026-05-25  
**目标：** 将 ai-pm（Next.js 16 + SQLite + 本地文件存储）以生产模式运行在本机 Docker 环境中，替代直接执行 `npm run dev`。

---

## 背景与约束

- 数据库：SQLite（`better-sqlite3`，原生模块），文件位于 `data/pm.db`
- 文件存储：本机 `storage/` 目录，已有现存数据需迁移
- Obsidian Vault：本机某目录，初次迁移后内容复制进容器专用 volume，后续用 `docker cp` 更新
- LLM：自建 OpenAI 兼容代理，地址配置在 `LLM_BASE_URL`
- 数据持久化：现有 `data/`、`storage/` 数据需迁移进 Docker 环境

---

## 一、整体架构

### 新增文件

```
MyProject/
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
└── scripts/
    └── migrate-to-docker.sh
```

### Named Volumes

| Volume 名 | 容器内挂载路径 | 用途 |
|---|---|---|
| `ai-pm-data` | `/app/data` | SQLite 数据库文件 |
| `ai-pm-storage` | `/app/storage` | 上传文件存储 |
| `ai-pm-obsidian` | `/app/obsidian` | Obsidian Vault 内容 |

所有数据通过 named volumes 持久化，容器重建不丢失数据。

### 环境变量

通过现有 `.env.local` 文件注入（`env_file` 指令），docker-compose 额外覆盖路径类变量：

- `DATABASE_URL=file:./data/pm.db`
- `STORAGE_PATH=./storage`
- `OBSIDIAN_VAULT_PATH=/app/obsidian`

`.env.local` 不进入镜像（`.dockerignore` 排除）。

---

## 二、Dockerfile 构建策略

采用**三阶段多阶段构建**，基础镜像 `node:20-alpine`。

### Stage 1 — deps

安装所有 npm 依赖，包含 `better-sqlite3` 原生模块编译所需工具（`python3`、`make`、`g++`）。

### Stage 2 — builder

从 deps 复制 `node_modules`，执行 `next build`，生成 `.next/` 构建产物。

### Stage 3 — runner

- 只复制 `.next/`、`public/`、`package.json`、完整 `node_modules/`（因 `serverExternalPackages` 配置，`better-sqlite3`、`pdf-parse`、`pdfjs-dist` 不会被 bundle，必须保留）
- 创建非 root 用户 `nextjs` 运行应用
- 暴露端口 3000，启动命令 `next start`

---

## 三、docker-compose.yml 与环境变量管理

```yaml
# 核心结构（伪代码）
services:
  ai-pm:
    build: .
    ports: ["3000:3000"]
    restart: unless-stopped
    env_file: .env.local
    environment:
      DATABASE_URL: file:./data/pm.db
      STORAGE_PATH: ./storage
      OBSIDIAN_VAULT_PATH: /app/obsidian
    volumes:
      - ai-pm-data:/app/data
      - ai-pm-storage:/app/storage
      - ai-pm-obsidian:/app/obsidian

volumes:
  ai-pm-data:
  ai-pm-storage:
  ai-pm-obsidian:
```

### LLM 代理访问注意事项

若 `LLM_BASE_URL` 指向 `localhost`，容器内需改为 `http://host.docker.internal:<port>`，否则无法访问宿主机服务。迁移脚本会提示此项检查，不自动修改 `.env.local`。

---

## 四、数据迁移脚本

`scripts/migrate-to-docker.sh` 为**一次性**执行脚本，步骤：

1. 检查 Docker 运行状态及 named volumes 是否已创建
2. 用临时容器（`docker run --rm -v`）将本机 `./data/` 复制到 `ai-pm-data` volume
3. 同上方式将 `./storage/` 复制到 `ai-pm-storage` volume
4. 提示用户输入本机 Obsidian Vault 路径，复制内容到 `ai-pm-obsidian` volume
5. 列出各 volume 内文件数，验证迁移结果

### 完整使用流程

```bash
# 1. 检查 .env.local，如果 LLM_BASE_URL 是 localhost，改为 host.docker.internal
# 2. 首次构建并启动（自动创建 named volumes）
docker compose up -d --build

# 3. 一次性数据迁移
bash scripts/migrate-to-docker.sh

# 4. 访问应用
open http://localhost:3000

# 日常操作
docker compose up -d    # 启动
docker compose down     # 停止
docker compose logs -f  # 查看日志

# 更新 Obsidian Vault 内容（后续需要时）
docker cp /path/to/vault/. $(docker compose ps -q ai-pm):/app/obsidian/
```

---

## 五、不在本次范围内

- 远程服务器部署（CI/CD、镜像推送）
- 数据库从 SQLite 迁移到其他数据库
- Nginx 反向代理 / HTTPS
- 多环境（staging/production）区分
