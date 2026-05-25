#!/bin/sh
set -e

# 修复 volume 目录权限（处理预先创建的 volume 场景）
chown -R nextjs:nodejs /app/data /app/storage /app/obsidian 2>/dev/null \
  || echo "WARNING: chown /app/{data,storage,obsidian} failed — check volume permissions" >&2

# 运行数据库迁移（以 nextjs 用户执行）
echo '[entrypoint] Running DB migrations...'
su-exec nextjs npm run db:migrate

# 启动 Next.js（exec 确保 SIGTERM 直达 node 进程）
echo '[entrypoint] Starting Next.js...'
exec su-exec nextjs npm run start
