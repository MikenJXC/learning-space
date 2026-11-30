# Study Space / 学习空间

An English / Simplified Chinese study platform for organizing course files by course and chapter.

一个支持简体中文和英文的学习平台，按课程与章节管理课件。

## Features / 功能

- Username/password registration, sign-in and account settings; passwords require 9–128 characters.
- A course/chapter matrix with expandable chapters, recoverable course deletion, uploads and downloads.
- PPTX, PDF and DOCX readers; slide zoom, fit-to-window and saved reading progress.
- Per-page PNG/JPG replacements for PPTX preview errors, shared across your devices without modifying the original deck.
- Responsive mobile/tablet/desktop layouts. Mobile uses one reading panel instead of side-by-side mode.
- English/Chinese language switch with browser-language detection and local preference storage.
- Personal effort dashboard with active study time, sessions, study calendar, hourly distribution and per-course progress.
- Daily study timeline: four six-hour rows, per-day total, date selection and detailed hour views. The original rolling last-60-minute view remains available. Hover, tap or use Tab to inspect start/end times and durations. The snapshot stays fixed while viewing; historical estimates are distinguished from precise start/stop periods.
- Touch-friendly notebook editing menu with a single dismissible popup; desktop native editing shortcuts remain available.
- Study timing uses a server-synchronized monotonic clock, flushes the final interval after pending uploads, and separates footprints after long pauses. New records preserve observed start/end times; legacy times are marked approximate. Overnight footprints show both dates using the same displayed statistics timezone.
- 34 lifetime achievements for focused time, learning days, streaks, reading, notes and course exploration. Quiet, dismissible celebrations last 4.2 seconds, with brief effects that respect reduced-motion preferences.
- A compact reading workbench: drag the top open buttons to reorder slides, study documents and notes, with no separate drag or paging row.
- Automatic layout: one open window fills the area; desktop/tablet show up to two panes and phones show one. Additional windows are reached with inline navigation. No manual split button is needed.
- One private notebook per slide file, with automatic saving, local draft recovery, conflict-safe cloud merging and Markdown export.
- A mind map image window: upload/replace/download a PNG or JPG per slide file, with fit-to-window, zoom and panning. Three primary window buttons are separated from appended extension buttons; drag an extension onto a primary button to swap their slots.

学习文档列表始终显示当前章节的全部学习文档。笔记仅按当前课程、章节中的 PPT 独立保存；切换学习文档不会更换笔记，也没有文档关联或筛选设置。

阅读台可打开 PPT、学习文档、学习笔记与思维导图。顶部前三个位置之间保留原来的拖动排序；第三个位置后有竖线，新增窗口类型默认接在右侧。将右侧按钮拖到左侧任一按钮上，会精确交换两者位置并打开换入的窗口，被换出的窗口保留阅读位置或草稿。触屏拖动与 Alt+左右方向键也可调整。单窗口自动铺满；电脑和平板最多同时显示两个窗口，手机显示一个。前三个窗口都打开时，在同一排按钮内切换。

每份 PPT 独立保存笔记和一张思维导图图片，互不绑定学习文档选择。思维导图支持上传、更换、下载 PNG/JPG（最多16 MB）、等比缩放、适合窗口和放大后拖动浏览；当前版本不自动生成导图。窗口顺序为当前设备、当前账号的本地偏好，图片则存到账号私有的 D1/R2，其他设备可读取。删除原 PPT 会同时清理其导图；软删除课程保留导图以便恢复。

笔记每 1.5 秒尝试保存，未同步的文本会暂存本机；多窗口冲突时可先导出，再合并保留双方内容。删除原 PPT 会同时删除其笔记；软删除课程则保留这些数据以便恢复。已应用的历史数据库迁移保持不变。

课程名、文件名及课件正文保留原文，语言切换只翻译网站界面。AI 批注和自动生成学习文档尚未实现。

Course names, filenames and uploaded document content remain in their original language. AI annotation and note generation are not implemented yet.

PPTX 某一页预览错位、缺失公式或图片时，可点击缩放工具栏的图片按钮，上传 PowerPoint 中正确显示的完整单页 PNG/JPG（最多 16 MB）。该页会优先使用截图并按窗口等比缩放，其他页面仍使用原预览；可随时恢复原始预览。原文件下载、笔记和阅读进度不受替换操作影响。图片按账号、课件和页码单独保存到 R2，手机和电脑读取同一份图片。网站不会自动判断公式是否正确，替换图需要人工核对完整性。

## Daily study timeline / 每日学习时间线

努力成果页默认以本机时区显示一天的00:00–24:00，分成四行，每行六小时，统计全天及各时段的有效学习时间。可选择日期、查看任意一小时，并保留进入页面前最近60分钟的原视图。悬停、点按或用Tab键选中蓝色线段，可查看起止时间和时长；暂停间隙保留，多窗口重叠时段去重，旧记录以浅蓝色标为估算。记录截至打开页面时，停留期间时间线保持静止。

This repository sync contains the source deployed as version 40 (Sites source commit `5a7260c1c68292b6052536c995dcc6be66395978`). Runtime secrets, uploaded files, replacement slide images and account data remain outside the repository.

## Run locally / 本地运行

“小小里程碑”按全部历史记录计算，共34项，支持筛选、进展和永久保存已获徽章；不受统计日期范围影响。旧记录首次汇总时只弹出一个合并提醒，之后同一成就跨窗口、跨设备不会重复提醒。提醒无声，约4.2秒自动消退，彩屑约1秒结束，可立即关闭；系统设置减少动态效果时关闭动画。阅读到末尾只代表阅读位置，不代表掌握知识。

Requires Node.js 22.13+ and npm.

```sh
npm ci
npm run build
```

Apply SQL migrations from `drizzle/` in their journal order to the local DB binding (see Local D1 migrations below), then start:

```sh
npm run dev
```

Open the printed loopback URL and register a development account. Local preview data is separate from production. Do not run account QA scripts against production without intentionally authorizing account creation.

## Storage and deployment / 存储与部署

The app uses Cloudflare Workers with D1 (`DB`) for accounts, courses, chapters and reading progress, and R2 (`BUCKET`) for uploaded files. GitHub contains source code only, not a running full-stack host. GitHub Pages alone cannot run this app's database, uploads or authentication.

源码不包含课件、数据库、用户数据或运行时密钥。现有网站数据仍在托管平台上；把代码上传 GitHub 不会搬迁这些数据。

Deployment requires your own Site project and its DB/R2 bindings. This checkout's `.openai/hosting.json` belongs to the existing deployment; copies of this project must use a newly registered project ID, not reuse it. Apply database migrations on the destination platform. Owner account bootstrap is optional and uses runtime secrets `OWNER_ACCOUNT_ID`, `OWNER_USERNAME`, and `OWNER_PASSWORD_HASH` (hashed with the implementation in `lib/password.ts`). Never store passwords, hashes, tokens or those runtime values in GitHub. Accounts created through registration have separate private libraries and do not become administrators automatically.

## Checks / 检查

```sh
node node_modules/typescript/bin/tsc --noEmit
node scripts/test-i18n.mjs
node scripts/test-slide-frame.mjs
node scripts/test-workbench.mjs
node scripts/test-effort.mjs
node scripts/test-effort-tracker.mjs
node scripts/test-effort-timeline.mjs
node scripts/test-effort-timeline-api.mjs
node scripts/test-library-copy.mjs
node scripts/test-note-editing.mjs
node scripts/test-achievements.mjs
```

## Framework and hosting reference

A clean full-stack starter running on [vinext](https://github.com/cloudflare/vinext), with optional Cloudflare D1 and Drizzle support.

## Prerequisites

- Node.js `>=22.13.0`
- Portable: Windows, macOS, or Linux; no Bash required
- Managed Linux: managed Linux runtime with Bash, `flock`, `curl`, `sha256sum`, and GNU `timeout`
- Git is required only for publishing

## Sites Lifecycle

The Sites initializer copies the shared starter and selects managed-linux only when `SITES_MANAGED_LINUX_CONTAINER=1`; otherwise it selects portable. It saves the selection only in ignored `.sites-runtime/execution-profile.json`. Both profiles copy/configure first, then use the plugin's separate `install-dependencies.mjs` step to measure installation independently. Edit source under `app/` and follow the Sites skill for installation, preview, builds, and publishing.

Run `node <plugin-root>/scripts/configure-execution-profile.mjs` only when the profile is unknown for the current checkout and environment. Profile changes do not alter tracked source or require reinstalling otherwise-valid dependencies; restart an existing preview to use the new selection. Do not commit or upload `.sites-runtime/`.

This starter does not use `wrangler.jsonc`.

`install:ci` runs `npm ci` once against the shared lockfile, disables parent-workspace discovery, and includes required dev/optional dependencies despite production/omit settings. Sharp defaults to prebuilt binaries unless explicitly configured otherwise. Do not overlap installers.

- **Portable:** Preserve host HOME, npm cache, registry, proxy, temporary paths, retry/concurrency settings, and lifecycle-script policy. Use `--prefer-offline --no-audit --no-fund`.
- **Managed Linux:** Use the existing project-local HOME/cache/tmp setup and Linux install lock, tarball preflight, and timeout. Restore the image-seeded npm cache only when its lockfile hash matches; retain network fallback. Builds keep their existing timeout. These helpers are not invoked by the portable profile.

`scripts/sites-env.mjs` preserves the caller's HOME, npm cache, proxy, XDG, and temporary-directory configuration while defaulting Wrangler and Miniflare state to the checkout. If npm reports an unwritable cache, select a writable path with `npm_config_cache` for that install. The `dev` and `start` scripts also keep Wrangler logs inside the checkout. Generated `.sites-runtime/` and `.wrangler/` directories are disposable and ignored by Git.

On portable, `npm run dev` uses `vinext dev` with HMR, starting at port 5173. Vinext records the running server in ignored `.vinext/` state, rejects an ordinary duplicate launch, and recovers stale state after a stopped process; exactly simultaneous starts can race. Pass `--port <port>` or `--hostname <host>` after `npm run dev --` when needed; keep portable previews on loopback.

For browser QA on managed Linux, use `sites-preview start`. The project's dev script runs Vite and accepts the supervisor's `--host 0.0.0.0 --port 4173 --strictPort` arguments. The internal browser uses `http://terminal.local:4173/`; it is not a user-facing URL. The supervisor owns the preview lifecycle. The ignored local profile survives the supervisor's cleared process environment.

The portable profile simulates ChatGPT sign-in only for loopback development requests. Visit `/signin-with-chatgpt?return_to=/` to sign in as `local_seedy` (`seedy@sites.test`, display name `Seedy`) and `/signout-with-chatgpt?return_to=/` to sign out. The development cookie preserves that identity across server restarts. Mock auth is disabled in the managed-linux profile and is not included in production builds; hosted authentication remains dispatch-owned.

The Worker uses `vinext/server/fetch-handler`, including Vinext's config-aware image handling. After building, `npm start` runs that Worker locally through Wrangler on `127.0.0.1`, sharing `.wrangler/state` with dev preview and local D1 migrations; it does not deploy the site or simulate sign-in. Use the URL printed by the server. Pass `npm start -- --port <port>` to select a different built-preview port.

Local previews use Miniflare's placeholder `Request.cf` metadata without a network lookup. Set `CLOUDFLARE_CF_FETCH_ENABLED=true` to opt into fetching preview metadata; this setting does not change hosted request metadata.

Local tool usage metrics are disabled by default. Set `WRANGLER_SEND_METRICS=true` to opt in.

## Included Shape

- edit site code under `app/`
- `app/chatgpt-auth.ts` provides optional dispatch-owned ChatGPT sign-in helpers
- `.openai/hosting.json` declares optional Sites D1 and R2 bindings
- `vite.config.ts` simulates declared bindings for local development
- `db/index.ts` reads the D1 binding from the Cloudflare Worker environment
- `db/schema.ts` starts intentionally empty
- `@cloudflare/workers-types` provides Worker types; `cloudflare-env.d.ts` declares optional `DB`/`BUCKET` bindings—update these declarations if binding names change
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Workspace Auth Headers

Signed-in visitors receive both `oai-authenticated-user-id` and `oai-authenticated-user-email`. Private Sites require every visitor to sign in; public Sites may also have anonymous visitors, for whom neither header is present.

The user ID is stable for the same user on the same Site and different across Sites. Use it as the durable user key; use email and name for display or contact purposes.

SIWC-authenticated workspace sites may also receive `oai-authenticated-user-full-name` when the user's SIWC profile has a non-empty `name` claim. The full-name value is percent-encoded UTF-8 and is accompanied by `oai-authenticated-user-full-name-encoding: percent-encoded-utf-8`.

Treat the full name as optional and fall back to email when it is absent:

```tsx
import { headers } from "next/headers";

export default async function Home() {
  const requestHeaders = await headers();
  const userId = requestHeaders.get("oai-authenticated-user-id");
  const email = requestHeaders.get("oai-authenticated-user-email");
  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  const fullName =
    encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") ===
      "percent-encoded-utf-8"
      ? decodeURIComponent(encodedFullName)
      : null;

  const displayName = fullName ?? email;
  // ...
}
```

## Optional Dispatch-Owned ChatGPT Sign-In

Import the ready-to-use helpers from `app/chatgpt-auth.ts` when the site needs optional or required ChatGPT sign-in:

- Use `getChatGPTUser()` for optional signed-in UI.
- Use the returned `userId` as the stable user key for user-owned records; do not use email as a durable identifier.
- Use `requireChatGPTUser(returnTo)` for server-rendered pages that should send anonymous visitors through Sign in with ChatGPT.
- In a Server Component, start sign-in with `<a href={chatGPTSignInPath(returnTo)} target="_top">`. The auth helper module is server-only; do not import it into a Client Component.
- Do not use `fetch`, XHR, a client-side router, or a framework link that can prefetch the sign-in route. SIWC must start as a top-level navigation.
- Never request the AuthAPI authorization endpoint directly. The dispatch-owned `/signin-with-chatgpt` route must start the SIWC flow.
- Use `chatGPTSignOutPath(returnTo)` for browser sign-out links or actions.
- Pass a same-origin relative `returnTo` path for the destination after sign-in or sign-out. The helper validates and safely encodes it.
- Mark protected pages with `export const dynamic = "force-dynamic"` because they depend on per-request identity headers.

Dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, the OAuth cookies, and identity header injection. Do not implement app routes for those reserved paths. Routes that do not import and call the helper remain anonymous-compatible.

SIWC establishes identity only; it does not prove workspace membership. Use the Sites hosting platform's access policy controls for workspace-wide restrictions, or enforce explicit server-side membership or allowlist checks.

Use SIWC for account pages, user-specific dashboards, saved records, and write actions tied to the current ChatGPT user. Leave public content anonymous.

## Local D1 migrations

For a D1-backed local preview, generate SQL with `npm run db:generate`. Build once through the Sites skill's build entrypoint (or `npm run build` for standalone use) to generate `dist/server/wrangler.json`, rebuilding if bindings change. From the project root, apply each pending migration in order:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_example.sql
```

Replace the filename with the pending migration and `DB` with your D1 binding name if different. Use `.wrangler/state`, not `.wrangler/state/v3`; Wrangler adds the versioned directories. Do not replay migrations already applied locally. This updates only the preview database; publishing applies production migrations separately.

## Diagnostic Commands

- `npm run install:ci`: perform the one locked dependency install
- `npm run dev`: start the Vite/Vinext development server
- `npm run build`: build the deployable Sites artifact
- `npm run start`: preview the built Worker locally with D1/R2 support
- `npm run db:generate`: generate Drizzle migrations after schema changes

When using the Sites plugin, follow its skill instructions for installation, builds, and publishing. These npm commands remain available for standalone use.

The portable build runs Vinext directly without a host `timeout` command. The managed-linux build uses `scripts/build-verified.sh` and its existing `SITES_BUILD_TIMEOUT` setting.

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)
