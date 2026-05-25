#!/bin/sh
set -e

# 修复 volume 目录权限（处理预先创建的 volume 场景）
chown -R nextjs:nodejs /app/data /app/storage /app/obsidian 2>/dev/null \
  || echo "WARNING: chown /app/{data,storage,obsidian} failed — check volume permissions" >&2

# 以 nextjs 用户执行（exec 确保信号直达 node 进程）
exec su-exec nextjs sh -c "
  echo '[entrypoint] Running DB migrations...' && \
  npm run db:migrate && \
  echo '[entrypoint] Starting Next.js...' && \
  npm run start
"
