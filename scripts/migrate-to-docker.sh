#!/usr/bin/env bash
set -euo pipefail

# 确保脚本始终在项目根目录运行
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "${SCRIPT_DIR}/.."

trap 'error "迁移意外中断（line $LINENO），请检查 Docker volume 状态"' ERR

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

warn "迁移前请确认应用已停止（docker compose down），否则可能产生损坏的 SQLite 数据库文件"
info "迁移 data/ 目录到 ai-pm-data volume..."
if [ ! -d "./data" ] || [ -z "$(ls -A ./data 2>/dev/null)" ]; then
  warn "本机 ./data 目录为空，跳过数据库迁移（容器首次启动时会自动创建空库）"
else
  docker run --rm \
    -v "$(pwd)/data:/source:ro" \
    -v "ai-pm-data:/dest" \
    alpine:3 sh -c "cp -rp /source/. /dest/"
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
    alpine:3 sh -c "cp -rp /source/. /dest/"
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
    alpine:3 sh -c "cp -rp /source/. /dest/"
  info "Obsidian Vault 迁移成功"
fi

# ── 验证结果 ──────────────────────────────────────────────────────────────

echo ""
info "验证迁移结果..."

DATA_COUNT=$(docker run --rm -v ai-pm-data:/data alpine:3 sh -c "find /data -type f | wc -l")
STORAGE_COUNT=$(docker run --rm -v ai-pm-storage:/storage alpine:3 sh -c "find /storage -type f | wc -l")
OBSIDIAN_COUNT=$(docker run --rm -v ai-pm-obsidian:/obsidian alpine:3 sh -c "find /obsidian -type f | wc -l")

echo ""
echo "  ai-pm-data    : ${DATA_COUNT} 个文件"
echo "  ai-pm-storage : ${STORAGE_COUNT} 个文件"
echo "  ai-pm-obsidian: ${OBSIDIAN_COUNT} 个文件"
echo ""
info "迁移完成！访问应用: http://localhost:3000"
