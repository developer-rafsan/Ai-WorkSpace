# NanoPiCode AI Workspace

<p align="center">
  <img src="docs/assets/manager-workspace-banner.jpg" alt="NanoPiCode AI Manager coordinating research, conversations, and tasks" width="100%" />
</p>

<p align="center">
  A private, single-owner workspace where an AI Manager understands requests, checks the available team, and routes work to specialist agents.
</p>

<p align="center"><strong>Next.js · Fastify · PostgreSQL · Prisma · Telegram</strong></p>

## Overview

NanoPiCode brings chat, task tracking, agent teams, web research, and personal memory into one self-hosted workspace. Talk to the Manager in the web app or through Telegram. It can answer ordinary questions, report the current workspace state, or turn a work request into a task for a suitably skilled agent.

The workspace is designed for one owner. Teams and agents are created by the owner; setup does not create sample teams or agents. The current built-in skill is **Research**.

## What it can do

- **Understand and route requests.** The configured Manager model considers the message and conversation, then checks the requested capability against team skills, enabled agents, and workload. A special keyword such as “research” is not required for a request to be treated as research work.
- **Answer workspace questions.** Ask which teams exist, what agents are doing, which agents are free, or how many tasks are active. The Manager can use the current workspace state when answering.
- **Create reviewable tasks.** A supported request is assigned to a matching agent. If that agent is busy, the task waits in its queue. The result is returned to chat and remains available for owner review.
- **Research the public web.** Research agents plan focused searches, inspect public pages, and prepare a source-linked report. The built-in search uses DuckDuckGo and Bing public result pages and does not require a separate search API key.
- **Remember useful context.** The Manager can save stable preferences as permanent memory and keep conversation-specific details as context memory. This is retrieval-based personalization; it does not train or change model weights.
- **Offer an occasional next step.** When the web Chat is open, the Manager may add a short, relevant thought after a period of inactivity. It skips this when there is no useful suggestion or a task needs attention.
- **Work from Telegram.** Telegram messages use the same Manager and task-routing pipeline as web chat.

## How a request moves through the workspace

```mermaid
flowchart LR
    Owner[Owner] -->|Web chat or Telegram| Manager[AI Manager]
    Manager -->|Conversation or workspace question| Reply[Manager reply]
    Manager -->|Work request| Router[Capability and availability check]
    Router -->|Matching team and free agent| Queue[Task queue]
    Queue --> Agent[Specialist agent]
    Agent -->|Research task| Web[Public web search and source review]
    Web --> Agent
    Agent --> Result[Result returned for owner review]
    Result --> Owner
```

The Manager uses its configured provider and model to interpret requests. Each agent has its own provider and model configuration. The Research skill does not select a separate model: the Research agent uses the model assigned to that agent.

When no team has the needed skill, or no suitable enabled agent exists, the Manager explains the gap instead of silently assigning unrelated work. It may offer a best-effort text response through another team if the owner explicitly approves that fallback.

## Research workflow

1. The Manager recognizes an information-gathering request and routes it to a team with the **Research** skill, even when the message does not say “research.”
2. The assigned agent plans a small set of distinct search queries.
3. The workspace searches public DuckDuckGo HTML results and falls back to Bing when needed. It reads a limited number of public result pages and filters out non-public network addresses.
4. The agent reviews the gathered evidence and returns a cited text report to chat and task history.

Search providers and source sites can rate-limit automated requests, change their page markup, or block access. JavaScript-only pages may have little readable content. Research is a text workflow: agents do not browse authenticated accounts, inspect local files, or execute code.

## Current scope and limits

- The built-in workspace skill is **Research**. Add teams and agents and explicitly assign the skill before asking the Manager to route Research tasks.
- Agent results are text deliverables. Agents do not modify local project files, run shell commands, or deploy applications.
- Task execution uses a process-local queue. Run a single API process for reliable agent scheduling. PostgreSQL stores configuration, conversations, memories, tasks, runs, and task events; queued tasks can resume after an API restart, while interrupted running or approval-waiting tasks are marked failed with an event explaining that they need review and resubmission.
- Finished work is marked ready for review. The owner decides when to mark a task complete.
- If the Manager provider is not connected or cannot answer, local fallback rules can handle only simpler routing cases. Nuanced intent and automatic memory classification require a working Manager model.
- A Telegram bot pairs with the first chat that messages it after connection. Connect it from the intended private chat.

## Architecture

| Path | Responsibility |
| --- | --- |
| `apps/web` | Next.js dashboard for Chat, Tasks, Teams & agents, Skills, and Settings |
| `apps/api` | Fastify API, Google sign-in, Manager routing, Research execution, Telegram, and task lifecycle |
| `packages/shared` | Shared TypeScript schemas and workspace types |
| `prisma` | PostgreSQL schema, migrations, and owner seed |
| `scripts/setup.mjs` | Local setup page that installs dependencies, starts PostgreSQL, applies migrations, and launches the app |

The web app runs on port `3000`; the API runs on port `4100`. PostgreSQL 16 runs on port `5432` through Docker Compose.

## Requirements

- Node.js 20 or newer
- Corepack with the pnpm version pinned in `package.json` (pnpm 9.15)
- Docker Desktop or Docker Engine with Compose
- A Google OAuth web client for sign-in
- An API key for a supported AI provider for model-powered chat and agent work (Mock Provider is available for demos)

## Local setup

### 1. Get the source and install dependencies

```sh
git clone https://github.com/developer-rafsan/Ai-WorkSpace.git
cd Ai-WorkSpace
corepack enable
corepack pnpm install
```

### 2. Configure environment variables

```sh
cp .env.example .env
```

Edit `.env` and set:

| Variable | Purpose |
| --- | --- |
| `AUTH_SECRET` | Long, random secret for signed owner sessions and provider-key encryption. Generate one with `openssl rand -hex 32`. |
| `GOOGLE_CLIENT_ID` | OAuth client ID from Google Cloud |
| `GOOGLE_CLIENT_SECRET` | OAuth client secret from Google Cloud |
| `GOOGLE_ALLOWED_EMAIL` | The one Google account allowed to sign in |
| `GOOGLE_REDIRECT_URI` | OAuth callback; for the default local setup use `http://localhost:4100/api/auth/google/callback` |

The example environment points PostgreSQL at the local Docker Compose database. `API_PORT`, `API_URL`, and `WEB_ORIGIN` are already set for local development. If you change the API port or deploy behind a public HTTPS address, update the corresponding URLs and the Google OAuth redirect URI.

In Google Cloud, create an OAuth client of type **Web application** and add the callback above under **Authorized redirect URIs**. Set `GOOGLE_ALLOWED_EMAIL` to the same account you will use in the browser.

Keep `.env` private. If you set `PROVIDER_ENCRYPTION_KEY`, keep it stable too; saved provider credentials cannot be decrypted if the encryption key changes.

### 3. Start the database and apply migrations

```sh
docker compose up -d postgres
corepack pnpm exec prisma generate
corepack pnpm db:migrate
corepack pnpm db:seed
```

### 4. Run the web app and API

```sh
corepack pnpm dev
```

Open <http://localhost:3000>. The API health check is at <http://localhost:4100/health>.

On macOS, `./Setup.command` opens a local setup page on port `4173`. Choose **Setup and run** to install dependencies, start PostgreSQL, apply migrations, and launch the app. Google OAuth still needs to be configured in `.env` before sign-in.

## First-time workspace configuration

1. Sign in with the Google account listed in `GOOGLE_ALLOWED_EMAIL`.
2. Open **Settings → AI providers**, connect a provider with its API key, and test the connection. OpenRouter, OpenAI, Anthropic, Gemini, DeepSeek, and compatible custom endpoints are supported by the current provider UI.
3. Open **Teams & agents → Workspace manager** and choose the connected provider and model for the Manager.
4. Create a team, assign it the **Research** skill, and add an enabled agent with a connected provider and model.
5. Ask the Manager a normal question, a workspace-status question, or a request for public information. Review assigned work in **Tasks** and mark a finished task complete when you are satisfied with it.

The Manager and Research agent can use different providers and models. Connecting a ChatGPT Plus subscription does not provide API access; ChatGPT and Codex provider connections require an API key from the provider platform.

## Memory and Manager suggestions

- **Permanent memory** is for stable preferences and work habits that can help in future conversations.
- **Context memory** is limited to the current web conversation or paired Telegram chat.
- The Manager evaluates messages and decides whether a useful, supported note should be saved. Routine greetings and low-confidence or duplicate notes are skipped. Relevant memory is retrieved into later Manager and agent prompts; model weights are not updated.
- The Manager may send one concise proactive thought after at least 45 minutes of inactivity in the current web conversation, only while the Chat screen is open and visible, with no active or review-needed task, and at most once per 24 hours. It sends nothing when there is no useful suggestion. This feature requires a connected Manager provider and may make a provider request.
- Web conversation history and memories are stored in PostgreSQL. Starting a new conversation creates a new context while keeping permanent memory available.

## Telegram setup

Create a bot with [BotFather](https://t.me/BotFather), then open **Settings → Telegram** and enter its bot token. On localhost, the API uses long polling, so a public URL is not required. For a deployed setup with an HTTPS `API_URL`, it registers a Telegram webhook.

The first Telegram chat to message the connected bot is paired with the workspace. Keep the bot private and start it from the account you intend to use. After an agent finishes a task, send `/complete TASK_ID` in that Telegram chat to mark the task complete.

## Verification commands

```sh
corepack pnpm typecheck
corepack pnpm lint
corepack pnpm test
corepack pnpm --filter @nano/web build
```

## Security and data

- Sign-in uses Google OAuth and accepts only the configured `GOOGLE_ALLOWED_EMAIL` account.
- Provider and Telegram credentials are encrypted server-side with AES-256-GCM. The encryption key is derived from `PROVIDER_ENCRYPTION_KEY`, or from `AUTH_SECRET` when no separate key is set.
- PostgreSQL stores workspace configuration, conversations, memories, tasks, task events, and agent results. Back up the database before upgrades or migration changes.
- When using an AI provider, the relevant message, conversation context, and retrieved memories may be sent to that provider to generate a decision or response. Review the provider's data policy before connecting it.
- The default Docker Compose database credentials are for local development. Set strong credentials and restrict network access before exposing a database or API outside your machine.

## License

No license has been added yet. All rights remain with the project owner unless a license is added to this repository.
