FROM node:22-alpine

RUN corepack enable && corepack prepare pnpm@12.6.0 --activate

WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/client/package.json ./apps/client/

RUN pnpm install --frozen-lockfile

COPY packages/shared ./packages/shared
COPY apps/client ./apps/client

WORKDIR /app/apps/client

EXPOSE 5173

CMD ["pnpm", "dev", "--host"]
