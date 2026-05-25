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

# 安装 su-exec 并创建非 root 用户
RUN apk add --no-cache su-exec \
 && addgroup --system --gid 1001 nodejs \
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
COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

EXPOSE 3000
ENV PORT=3000

ENTRYPOINT ["/app/entrypoint.sh"]
