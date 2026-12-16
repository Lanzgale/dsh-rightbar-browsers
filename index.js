/**
 * Host half: one write route so the Client can save edits.
 *
 * The client-side workspace API (`@deepseek-ai/dsh-api-workspace-files`) is
 * read-only by design, so this bundle adds the missing write path itself:
 *
 *   POST /rightbar-browsers/write
 *   headers: content-type: application/json, x-rightbar-browsers: 1
 *   body:    { "path": "<absolute path>", "content": "<utf8 text>" }
 *   reply:   { ok: true, bytes, mtime } | { ok: false, code, message }
 *
 * Safety rules:
 * - The custom header makes the request non-simple, so a cross-origin page
 *   cannot send it without a CORS preflight this route never approves.
 * - Only existing regular files are rewritten; the route never creates a file
 *   and never follows a directory.
 * - The body is read with a hard byte cap.
 */
import { constants as fsConstants } from 'node:fs'
import { access, mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zstdDecompressSync } from 'node:zlib'

const WRITE_PATH = '/rightbar-browsers/write'
const RAW_PATH = '/rightbar-browsers/raw'
const REPOS_PATH = '/rightbar-browsers/repos'
const GROUPS_PATH = '/rightbar-browsers/groups'
const REPO_PATH = '/rightbar-browsers/repo'
const LEDGER_PATH = '/rightbar-browsers/ledger'
const PRICES_PATH = '/rightbar-browsers/prices'
const HEADER = 'x-rightbar-browsers'
const MAX_BODY_BYTES = 8 * 1024 * 1024
const MAX_RAW_BYTES = 32 * 1024 * 1024

// ---------- GitHub 仓库浏览（第二档）用的常量与工具 ----------
// token 的来源是 Windows User 级环境变量（dsh-git-connect 技能 §1 里写着怎么设）。
// 这里**不读** ~/.dsh/.credentials.yaml：Windows 版 DSH 的 refs 存的是加密 grant，
// 里面没有明文 GitHub token（那是旧 WSL 版的做法）。
const GITHUB_API = 'https://api.github.com'
const GITHUB_PER_PAGE = 100
const GITHUB_MAX_PAGES = 5
const REPOS_CACHE_MS = 60 * 1000

const dshHome = () =>
  process.env.DSH_HOME && process.env.DSH_HOME !== '' ? process.env.DSH_HOME : join(homedir(), '.dsh')
const groupsFile = () => join(dshHome(), 'storages', 'repo-browser', 'groups.json')
const githubToken = () => String(process.env.GITHUB_TOKEN || process.env.KEY_GH || '').trim()

/** 预览用的 MIME 表：只列能安全直出的类型，其余一律当二进制附件。 */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
}

/** @param {import('node:http').ServerResponse} res */
const sendJson = (res, status, payload) => {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}

/** @param {import('node:http').IncomingMessage} req */
const readBody = async (req) => {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('请求体过大'), { code: 'too-large' })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

// ---------- GitHub 仓库浏览（第二档）：分组、仓库字段、API ----------
const sanitizeGroups = (input) => {
  const out = {}
  if (input === null || typeof input !== 'object' || Array.isArray(input)) return out
  for (const [rawKey, value] of Object.entries(input)) {
    const key = String(rawKey).trim()
    if (key === '' || key.length > 60) continue
    if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) continue
    out[key] = [...new Set(value.map((item) => item.trim()).filter((item) => item !== ''))].slice(0, 2000)
  }
  return out
}

const readGroups = async () => {
  try {
    const parsed = JSON.parse(await readFile(groupsFile(), 'utf8'))
    return sanitizeGroups(parsed)
  } catch {
    return {}
  }
}

const writeGroups = async (groups) => {
  const file = groupsFile()
  await mkdir(dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  await writeFile(tmp, JSON.stringify(groups, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 })
  await rename(tmp, file)
}

const slimRepo = (repo) => ({
  name: repo.name,
  fullName: repo.full_name,
  htmlUrl: repo.html_url || 'https://github.com/' + repo.full_name,
  description: repo.description ?? '',
  language: repo.language ?? '',
  stars: repo.stargazers_count ?? 0,
  forks: repo.forks_count ?? 0,
  private: repo.private === true,
  fork: repo.fork === true,
  archived: repo.archived === true,
  pushedAt: repo.pushed_at ?? '',
  updatedAt: repo.updated_at ?? '',
  topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 20) : [],
})

const githubFetch = async (pathname, opts = {}) => {
  const token = githubToken()
  const headers = {
    'user-agent': 'dsh-rightbar-browsers/0.1 (DeepSeek Harness plugin)',
    accept: 'application/vnd.github+json',
    'x-github-api-version': '2022-11-28',
  }
  if (token !== '') headers.authorization = 'Bearer ' + token
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)
  try {
    const res = await fetch(GITHUB_API + pathname, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal,
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      return { error: 'GitHub API ' + res.status + ': ' + text.slice(0, 200), status: res.status }
    }
    return { data: await res.json() }
  } catch (error) {
    return { error: String((error && error.message) || error) }
  } finally {
    clearTimeout(timer)
  }
}

// ---------- 第三档：会话费用账本（会话浏览器） ----------
// 数据源：本机会话日志（session.v4.jsonl.zstd，多帧 zstd）；全量刷新时扫一遍。
// 平时监听 host 的 session/event，只把新提交的 usage 增量记进账本；
// 没有定时器、没有启动扫描、切档只是读已落盘的账本。
// 计费事件（与 WSL dsh-cost-timer 2026-11-19 后的口径一致）：
//   assistant/message 的 data.usage（主对话每次模型调用）
//   compaction/summary 的 data.usage（压缩摘要，真实扣费）
// 标题生成 / 搜索的旁路调用日志里没有 usage，不计。
// 价格：官方人民币页的三桶（缓存命中 / 未命中 / 输出），按调用时刻分峰谷；
// 价表变更按生效时间留历史版本，旧调用不跟新价重算。
const COST_LEDGER_VERSION = 3 // v3：会话带 usageSeq（事件流增量到哪了）；价表按生效时间留版本
const COST_PRICE_VERSION = 1
const COST_PRICE_HISTORY_VERSION = 1
const ZSTD_MAGIC = 0xfd2fb528
const OFFICIAL_PRICING_URL = 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing'

// 没同步过价表时的兜底：2026-12-15 从官方人民币价格页抄下来的数字（元 / 百万 token）。
const BUILTIN_PRICES = {
  version: COST_PRICE_VERSION,
  currency: 'CNY',
  fetchedAt: null,
  builtinAt: '2026-12-15',
  sourceUrl: OFFICIAL_PRICING_URL,
  models: {
    'deepseek-flash': {
      cacheHit: 0.02, cacheMiss: 1, output: 4,
      offPeak: { cacheHit: 0.02, cacheMiss: 1, output: 4 },
      peak: { cacheHit: 0.04, cacheMiss: 2, output: 8 },
    },
    'deepseek-v4-pro': {
      cacheHit: 0.15, cacheMiss: 4.5, output: 13.5,
      offPeak: { cacheHit: 0.15, cacheMiss: 4.5, output: 13.5 },
      peak: { cacheHit: 0.3, cacheMiss: 9, output: 27 },
    },
  },
}

// 官方页脚注（2026-12-15）：旧名 deepseek-v4-flash / deepseek-v4-flash-vision-exp
// 仍可调用，但已由 V4.1-Flash 提供服务、按 Flash 价格计费。查价时归一到当前模型名。
const PRICE_ALIASES = {
  'deepseek-v4-flash': 'deepseek-flash',
  'deepseek-v4-flash-vision-exp': 'deepseek-flash',
}

const costDir = () => join(dshHome(), 'storages', 'cost-ledger')
const ledgerFile = () => join(costDir(), 'ledger.json')
const pricesFile = () => join(costDir(), 'prices.json')
const pricesHistoryFile = () => join(costDir(), 'prices-history.json')
const holidaysFile = () => fileURLToPath(new URL('./holidays.json', import.meta.url))

const writeJsonAtomic = async (file, data) => {
  await mkdir(dirname(file), { recursive: true })
  const tmp = file + '.tmp'
  await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8')
  await rename(tmp, file)
}

const readPrices = async () => {
  try {
    const parsed = JSON.parse(await readFile(pricesFile(), 'utf8'))
    if (parsed && parsed.models && typeof parsed.models === 'object' && Object.keys(parsed.models).length > 0) {
      return parsed
    }
  } catch {
    /* 没同步过 / 文件坏了：用内置表 */
  }
  return BUILTIN_PRICES
}

const readLedger = async () => {
  try {
    const parsed = JSON.parse(await readFile(ledgerFile(), 'utf8'))
    if (parsed && parsed.sessions && typeof parsed.sessions === 'object') return parsed
  } catch {
    /* 还没算过 */
  }
  return null
}

const priceEffectiveFrom = (prices) => {
  if (typeof prices.fetchedAt === 'string' && Number.isFinite(Date.parse(prices.fetchedAt))) return prices.fetchedAt
  if (typeof prices.builtinAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(prices.builtinAt)) {
    return new Date(prices.builtinAt + 'T00:00:00+08:00').toISOString()
  }
  return new Date().toISOString()
}

const readPriceHistory = async () => {
  try {
    const parsed = JSON.parse(await readFile(pricesHistoryFile(), 'utf8'))
    const entries = Array.isArray(parsed && parsed.entries) ? parsed.entries : []
    const clean = entries.filter((entry) =>
      entry && typeof entry.effectiveFrom === 'string'
      && Number.isFinite(Date.parse(entry.effectiveFrom))
      && entry.models && typeof entry.models === 'object'
      && Object.keys(entry.models).length > 0)
    if (clean.length === 0) return null
    clean.sort((left, right) => Date.parse(left.effectiveFrom) - Date.parse(right.effectiveFrom))
    return { version: COST_PRICE_HISTORY_VERSION, entries: clean }
  } catch {
    /* 还没建历史 */
  }
  return null
}

// 价表只在“价格真的变了”时才追加一版；历史按 effectiveFrom 选，旧账不会随新价重算。
const ensurePriceHistory = async (prices) => {
  let history = await readPriceHistory()
  const snapshot = {
    effectiveFrom: priceEffectiveFrom(prices),
    fetchedAt: typeof prices.fetchedAt === 'string' ? prices.fetchedAt : null,
    currency: prices.currency || 'CNY',
    sourceUrl: prices.sourceUrl || OFFICIAL_PRICING_URL,
    models: prices.models,
  }
  if (history === null) {
    history = { version: COST_PRICE_HISTORY_VERSION, entries: [snapshot] }
    await writeJsonAtomic(pricesHistoryFile(), history)
    return history
  }
  const last = history.entries[history.entries.length - 1]
  if (JSON.stringify(last.models) !== JSON.stringify(prices.models)) {
    if (Date.parse(snapshot.effectiveFrom) <= Date.parse(last.effectiveFrom)) {
      snapshot.effectiveFrom = new Date(Date.now()).toISOString()
    }
    history.entries.push(snapshot)
    history.entries.sort((left, right) => Date.parse(left.effectiveFrom) - Date.parse(right.effectiveFrom))
    await writeJsonAtomic(pricesHistoryFile(), history)
  }
  return history
}

// 事件发生时刻适用的价格；该时刻之前的版本里找不准该模型时，退回最近的一个版本。
// 这样价表切换中间不会把旧调用按新价补算。
const priceEntryAt = (history, model, at) => {
  const entries = history && Array.isArray(history.entries) ? history.entries : []
  if (entries.length === 0) return null
  let picked = 0
  for (let index = 0; index < entries.length; index += 1) {
    const from = Date.parse(entries[index].effectiveFrom)
    if (Number.isFinite(from) && from <= at) picked = index
    else if (Number.isFinite(from) && from > at) break
  }
  for (let index = picked; index >= 0; index -= 1) {
    const found = priceEntryFor({ models: entries[index].models }, model)
    if (found !== null) return found
  }
  for (let index = picked + 1; index < entries.length; index += 1) {
    const found = priceEntryFor({ models: entries[index].models }, model)
    if (found !== null) return found
  }
  return null
}

// ---- 官方价格页解析（抄自 WSL dsh-cost-timer 的 parsePricingHtml，裁到 DeepSeek 人民币页） ----

const decodeEntities = (text) => String(text)
  .replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&mdash;/g, '—')
  .replace(/&amp;/g, '&')

const stripTags = (html) => decodeEntities(String(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim()

const parseTables = (html) => {
  const blocks = String(html).match(/<table[\s\S]*?<\/table>/gi) || []
  return blocks.map((block) => {
    const rows = []
    const trs = block.match(/<tr[\s\S]*?<\/tr>/gi) || []
    for (const tr of trs) {
      const cells = tr.match(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi) || []
      const row = cells.map((cell) => stripTags(cell.replace(/^<t[dh][^>]*>/, '').replace(/<\/t[dh]>$/, '')))
      if (row.length > 0) rows.push(row)
    }
    return rows
  })
}

const cellMoney = (cell) => {
  const text = cell || ''
  const usd = /(?:^|\s)\$([0-9]+(?:\.[0-9]+)?)/.exec(text)
  if (usd !== null) {
    const value = Number(usd[1])
    return Number.isFinite(value) ? { value, currency: 'USD' } : null
  }
  const cny = /([0-9]+(?:\.[0-9]+)?)\s*元/.exec(text)
  if (cny !== null) {
    const value = Number(cny[1])
    return Number.isFinite(value) ? { value, currency: 'CNY' } : null
  }
  return null
}

const MODEL_ID_RE = /deepseek-[a-z0-9_.-]+/i

const parseOfficialPricingHtml = (html) => {
  const tables = parseTables(html)
  const modelIds = []
  const tiers = {}
  let sawCny = false
  const metricOf = (cell) => {
    const text = (cell || '').trim()
    const upper = text.toUpperCase()
    if (upper.includes('CACHE MISS')) return 'cacheMiss'
    if (upper.includes('CACHE HIT')) return 'cacheHit'
    if (upper.includes('OUTPUT TOKENS')) return 'output'
    if (text.includes('缓存未命中')) return 'cacheMiss'
    if (text.includes('缓存命中')) return 'cacheHit'
    if (upper.includes('TOKEN') && text.includes('输出')) return 'output'
    return null
  }

  for (const rows of tables) {
    let lastMetric = null
    for (const row of rows) {
      const first = (row[0] || '').trim()
      if (/^MODEL$/i.test(first) || first === '模型') {
        const ids = row.slice(1).map((cell) => (MODEL_ID_RE.exec(cell || '') || [])[0]).filter(Boolean)
        if (ids.length > 0) modelIds.splice(0, modelIds.length, ...ids)
        continue
      }
      const metric = metricOf(row.join(' ')) || lastMetric
      if (metric !== null) lastMetric = metric
      const tierIdx = row.findIndex((cell) => {
        const text = (cell || '').trim()
        return /^OFF-PEAK$/i.test(text) || /^PEAK$/i.test(text) || text === '空闲时段' || text === '高峰时段'
      })
      if (tierIdx < 0) continue
      if (metric === null || modelIds.length === 0) continue
      const tierText = (row[tierIdx] || '').trim()
      const label = /^PEAK$/i.test(tierText) || tierText === '高峰时段' ? 'peak' : 'offPeak'
      const moneys = row.slice(tierIdx + 1, tierIdx + 1 + modelIds.length).map(cellMoney)
      if (moneys.some((v) => v === null)) continue
      if (moneys.some((v) => v.currency === 'CNY')) sawCny = true
      if (tiers[metric] === undefined) tiers[metric] = { offPeak: [], peak: [] }
      tiers[metric][label] = moneys.map((v) => v.value)
    }
  }

  const models = {}
  for (let k = 0; k < modelIds.length; k += 1) {
    const id = modelIds[k].toLowerCase()
    const off = {
      cacheHit: tiers.cacheHit && tiers.cacheHit.offPeak ? tiers.cacheHit.offPeak[k] : undefined,
      cacheMiss: tiers.cacheMiss && tiers.cacheMiss.offPeak ? tiers.cacheMiss.offPeak[k] : undefined,
      output: tiers.output && tiers.output.offPeak ? tiers.output.offPeak[k] : undefined,
    }
    if (off.cacheHit === undefined || off.cacheMiss === undefined || off.output === undefined) continue
    const peak = {
      cacheHit: tiers.cacheHit && tiers.cacheHit.peak ? tiers.cacheHit.peak[k] : undefined,
      cacheMiss: tiers.cacheMiss && tiers.cacheMiss.peak ? tiers.cacheMiss.peak[k] : undefined,
      output: tiers.output && tiers.output.peak ? tiers.output.peak[k] : undefined,
    }
    models[id] = {
      cacheHit: off.cacheHit,
      cacheMiss: off.cacheMiss,
      output: off.output,
      offPeak: off,
      peak: { cacheHit: peak.cacheHit === undefined ? off.cacheHit : peak.cacheHit, cacheMiss: peak.cacheMiss === undefined ? off.cacheMiss : peak.cacheMiss, output: peak.output === undefined ? off.output : peak.output },
    }
  }
  if (Object.keys(models).length === 0) {
    throw new Error('官方价格页里没解析出模型价格（页面结构可能变了）')
  }
  if (!sawCny) throw new Error('官方价格页不是人民币价表')
  return models
}

const fetchOfficialPrices = async () => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 20000)
  try {
    const res = await fetch(OFFICIAL_PRICING_URL, {
      headers: {
        'user-agent': 'dsh-rightbar-browsers/0.1 (DeepSeek Harness plugin)',
        accept: 'text/html,application/xhtml+xml',
      },
      signal: controller.signal,
    })
    if (!res.ok) throw new Error('官方价格页 HTTP ' + res.status)
    const html = await res.text()
    const models = parseOfficialPricingHtml(html)
    return {
      version: COST_PRICE_VERSION,
      currency: 'CNY',
      sourceUrl: OFFICIAL_PRICING_URL,
      fetchedAt: new Date().toISOString(),
      models,
    }
  } finally {
    clearTimeout(timer)
  }
}

// ---- 峰谷 / 节假日（北京时间） ----
// 官方 2026-12-15 价格页脚注：北京时间周一至周五（不含中国法定节假日）
// 9:00-12:00、14:00-18:00 为高峰；其余时段（含周末、法定节假日全天）为空闲时段。
// 节假日表放插件根目录 holidays.json（可逐年补），缺年份会显式告警（按工作日计价）。
const readHolidays = async () => {
  const dates = new Set()
  const years = new Set()
  try {
    const raw = JSON.parse(await readFile(holidaysFile(), 'utf8'))
    const table = raw && raw.years
    if (table && typeof table === 'object') {
      for (const [yearLabel, list] of Object.entries(table)) {
        const year = Number(yearLabel)
        if (!Number.isInteger(year) || !Array.isArray(list)) continue
        let kept = 0
        for (const item of list) {
          if (typeof item !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item)) continue
          dates.add(item)
          kept += 1
        }
        if (kept > 0) years.add(year)
      }
    }
    return { dates, years, error: null }
  } catch (error) {
    return { dates, years, error: String((error && error.message) || error) }
  }
}

const beijingDateKey = (ms) => {
  const d = new Date(ms + 8 * 3600 * 1000)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`
}

const beijingYear = (ms) => new Date(ms + 8 * 3600 * 1000).getUTCFullYear()

const isPeakAt = (atMs, holidays) => {
  const d = new Date(atMs + 8 * 3600 * 1000)
  const dow = d.getUTCDay()
  if (dow === 0 || dow === 6) return false
  if (holidays && holidays.dates.has(beijingDateKey(atMs))) return false
  const hour = d.getUTCHours()
  return (hour >= 9 && hour < 12) || (hour >= 14 && hour < 18)
}

// ---- token 用量与计价 ----
const finiteNumber = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

// 扫描日志与实时事件都用这一处解释 usage，避免两条路各长一张嘴。
const usageEventFields = (event) => {
  if (!event || (event.type !== 'assistant/message' && event.type !== 'compaction/summary')) return null
  const at = event.time
  if (!Number.isFinite(at) || !event.data) return null
  let usage
  let provider
  let model
  if (event.type === 'assistant/message') {
    usage = event.data.usage || (event.data.message && event.data.message.usage)
    const source = event.data.source || (event.data.message && event.data.message.source)
    provider = source && source.provider
    model = source && source.model
  } else {
    usage = event.data.usage
    provider = event.data.provider
    model = event.data.model
  }
  if (!usage) return null
  return {
    at,
    provider,
    model,
    usage: {
      input: finiteNumber(usage.inputTokens),
      cacheRead: finiteNumber(usage.cacheReadTokens),
      cacheWrite: finiteNumber(usage.cacheWriteTokens),
      output: finiteNumber(usage.outputTokens),
    },
  }
}

const priceEntryFor = (prices, model) => {
  const raw = typeof model === 'string' ? model.trim().toLowerCase() : ''
  if (raw === '') return null
  const id = PRICE_ALIASES[raw] || raw
  const entry = prices && prices.models ? prices.models[id] : null
  return entry && typeof entry === 'object' ? entry : null
}

const ratesFor = (entry, peak) => {
  const tier = peak ? entry.peak : entry.offPeak
  const src = tier && typeof tier === 'object' ? tier : entry
  const cacheMiss = finiteNumber(src.cacheMiss !== undefined ? src.cacheMiss : src.input)
  const cacheHit = src.cacheHit === undefined ? cacheMiss : finiteNumber(src.cacheHit)
  return { cacheHit, cacheMiss, output: finiteNumber(src.output) }
}

const callCost = (usage, rates) =>
  (usage.input * rates.cacheMiss + (usage.cacheRead + usage.cacheWrite) * rates.cacheHit + usage.output * rates.output) / 1000000

const recordUsage = (session, at, usage, provider, model, holidays, priceHistory, unpricedModels) => {
  const dateKey = beijingDateKey(at)
  let day = session.days[dateKey]
  if (day === undefined) day = session.days[dateKey] = { ...emptyFlat(), unpriced: false, byModel: {} }
  const modelKey = String(provider || '?') + ':' + String(model || '?')
  let bucket = day.byModel[modelKey]
  if (bucket === undefined) bucket = day.byModel[modelKey] = { ...emptyFlat(), priced: false }
  const entry = priceEntryAt(priceHistory, model, at)
  let priced = false
  let cost = 0
  if (entry !== null) {
    cost = callCost(usage, ratesFor(entry, isPeakAt(at, holidays)))
    priced = true
  } else if (model !== undefined && model !== null && unpricedModels) {
    unpricedModels.add(String(model))
  }
  const add = { ...usage, calls: 1, cost }
  addFlat(day, add)
  addFlat(bucket, add)
  bucket.priced = bucket.priced === true || priced
  if (!priced) day.unpriced = true
  return { priced, cost }
}

const emptyFlat = () => ({ input: 0, cacheRead: 0, cacheWrite: 0, output: 0, calls: 0, cost: 0 })

const addFlat = (target, source) => {
  target.input += finiteNumber(source.input)
  target.cacheRead += finiteNumber(source.cacheRead)
  target.cacheWrite += finiteNumber(source.cacheWrite)
  target.output += finiteNumber(source.output)
  target.calls += finiteNumber(source.calls)
  target.cost += finiteNumber(source.cost)
}

const finalizeTotal = (session) => {
  const total = { ...emptyFlat(), unpriced: false, byModel: {} }
  for (const day of Object.values(session.days)) {
    addFlat(total, day)
    if (day.unpriced === true) total.unpriced = true
    for (const [key, bucket] of Object.entries(day.byModel || {})) {
      if (total.byModel[key] === undefined) total.byModel[key] = { ...emptyFlat(), priced: bucket.priced !== false }
      addFlat(total.byModel[key], bucket)
      if (bucket.priced === false) total.byModel[key].priced = false
    }
  }
  session.total = total
  return session
}

// ---- zstd 多帧（与 WSL dsh-cost-timer 的 scan.js 同一套；每追加一次写一帧） ----
const scanZstdFrames = (buffer) => {
  const frames = []
  let offset = 0
  while (offset < buffer.length) {
    const start = offset
    if (buffer.length - offset < 4) return { frames, tornStart: start }
    if (buffer.readUInt32LE(offset) !== ZSTD_MAGIC) throw new Error('bad zstd magic at ' + offset)
    offset += 4
    const descriptor = buffer.readUInt8(offset)
    offset += 1
    if ((descriptor & 24) !== 0) throw new Error('reserved zstd frame-header bit')
    const contentSizeFlag = descriptor >>> 6
    const singleSegment = (descriptor & 32) !== 0
    const checksum = (descriptor & 4) !== 0
    const dictionaryFlag = descriptor & 3
    const dictionaryBytes = dictionaryFlag === 3 ? 4 : dictionaryFlag
    const contentSizeBytes = contentSizeFlag === 0 ? (singleSegment ? 1 : 0) : 1 << contentSizeFlag
    const remainingHeaderBytes = (singleSegment ? 0 : 1) + dictionaryBytes + contentSizeBytes
    if (buffer.length - offset < remainingHeaderBytes) return { frames, tornStart: start }
    offset += remainingHeaderBytes
    for (;;) {
      if (buffer.length - offset < 3) return { frames, tornStart: start }
      const blockHeader = buffer.readUIntLE(offset, 3)
      offset += 3
      const lastBlock = (blockHeader & 1) !== 0
      const blockType = (blockHeader >>> 1) & 3
      const blockSize = blockHeader >>> 3
      if (blockType === 3) throw new Error('reserved zstd block type')
      const payloadBytes = blockType === 1 ? 1 : blockSize
      if (buffer.length - offset < payloadBytes) return { frames, tornStart: start }
      offset += payloadBytes
      if (lastBlock) break
    }
    if (checksum) {
      if (buffer.length - offset < 4) return { frames, tornStart: start }
      offset += 4
    }
    frames.push({ start, end: offset })
  }
  return { frames, tornStart: undefined }
}

const readSessionDirs = async () => {
  const root = join(dshHome(), 'sessions')
  let groups
  try {
    groups = await readdir(root, { withFileTypes: true })
  } catch (error) {
    return { entries: [], error: String((error && error.message) || error) }
  }
  const entries = []
  for (const group of groups) {
    if (!group.isDirectory()) continue
    const groupDir = join(root, group.name)
    let dirs
    try {
      dirs = await readdir(groupDir, { withFileTypes: true })
    } catch {
      continue
    }
    for (const dir of dirs) {
      if (!dir.isDirectory()) continue
      const sessionDir = join(groupDir, dir.name)
      let names = []
      try {
        names = await readdir(sessionDir)
      } catch {
        /* 目录读不了也仍作为一个会话对象列出，后面标异常 */
      }
      let best = null
      let bestVersion = -1
      let legacy = null
      for (const name of names) {
        const match = /^session\.v(\d+)\.jsonl\.zstd$/.exec(name)
        if (match) {
          const version = Number(match[1])
          if (version > bestVersion) {
            bestVersion = version
            best = name
          }
        } else if (name === 'session.jsonl.zstd') {
          legacy = name
        }
      }
      if (best === null) best = legacy
      entries.push({
        group: group.name,
        dirName: dir.name,
        file: best === null ? null : join(sessionDir, best),
        dirPath: sessionDir,
      })
    }
  }
  return { entries, error: null }
}

const sessionCacheInfo = async (sessionId) => {
  const empty = { title: '', blank: false, turns: null, cwd: '', createdAt: null }
  if (!/^[A-Za-z0-9_-]+$/.test(sessionId)) return empty
  try {
    const raw = await readFile(join(dshHome(), 'storages', 'session_projcache', 'sessions', sessionId + '.json'), 'utf8')
    const parsed = JSON.parse(raw)
    const record = parsed && parsed.record
    const rows = record && record.rows
    if (!rows) return empty
    const val = (name) => rows[name] && rows[name].val
    const meta = val('sessionListMetadata') || {}
    const stats = val('sessionStats') || {}
    const identity = record.identity || {}
    const workingDirectory = val('workingDirectory')
    const titleVal = val('title')
    return {
      title: typeof titleVal === 'string' ? titleVal.trim() : '',
      blank: meta.blank === true,
      turns: typeof stats.turns === 'number' ? stats.turns : null,
      cwd: typeof identity.cwd === 'string' ? identity.cwd : (typeof workingDirectory === 'string' ? workingDirectory : ''),
      createdAt: typeof identity.createdAt === 'number' ? identity.createdAt : null,
    }
  } catch {
    /* 有的会话没缓存；退回日志里的标题 / 空 */
  }
  return empty
}

const readWorkspaceIndex = async () => {
  const indexed = new Set()
  const archived = new Set()
  let error = null
  try {
    const raw = await readFile(join(dshHome(), 'storages', 'workspace.json'), 'utf8')
    const parsed = JSON.parse(raw)
    for (const workspace of Object.values((parsed && parsed.tables && parsed.tables.workspaces) || {})) {
      for (const id of (workspace && workspace.sessionIds) || []) {
        if (typeof id === 'string' && id !== '') indexed.add(id)
      }
    }
    for (const id of (parsed && parsed.global && parsed.global.archivedSessionIds) || []) {
      if (typeof id === 'string' && id !== '') archived.add(id)
    }
  } catch (errorValue) {
    error = String((errorValue && errorValue.message) || errorValue)
  }
  return { indexed, archived, error }
}

const addIssue = (session, issue) => {
  if (!Array.isArray(session.issues)) session.issues = []
  if (!session.issues.includes(issue)) session.issues.push(issue)
}

const scanSessionFile = async (log, holidays, priceHistory, yearsSeen, unpricedModels) => {
  const session = {
    id: log.dirName,
    title: '',
    cwd: '',
    parentId: null,
    origin: '',
    depth: 0,
    createdAt: null,
    lastAt: null,
    days: {},
    issues: [],
  }
  let events = 0
  let skipped = 0
  let usageSeq = -1
  let title = ''
  let createdAtRaw = null
  let buffer
  try {
    buffer = await readFile(log.file)
  } catch (error) {
    return { session: null, bytes: 0, events, skipped, torn: false, warnings: ['读取失败：' + String((error && error.message) || error)] }
  }
  let framing
  try {
    framing = scanZstdFrames(buffer)
  } catch (error) {
    return { session: null, bytes: buffer.length, events, skipped, torn: false, warnings: ['日志损坏：' + String((error && error.message) || error)] }
  }
  for (const frame of framing.frames) {
    let text
    try {
      text = zstdDecompressSync(buffer.subarray(frame.start, frame.end)).toString('utf8')
    } catch {
      skipped += 1
      continue
    }
    for (const line of text.split('\n')) {
      if (line.length === 0) continue
      const wanted = line.includes('"usage"') || line.includes('"type":"session"') || line.includes('"type":"session/title"')
      if (!wanted) continue
      let event
      try {
        event = JSON.parse(line)
      } catch {
        skipped += 1
        continue
      }
      if (event.type === 'session') {
        if (typeof event.id === 'string' && event.id !== '') session.id = event.id
        if (typeof event.createdAt === 'number') createdAtRaw = event.createdAt
        if (typeof event.cwd === 'string') session.cwd = event.cwd
        if (typeof event.parentSession === 'string' && event.parentSession !== '') session.parentId = event.parentSession
        if (typeof event.origin === 'string') session.origin = event.origin
        if (typeof event.delegationDepth === 'number') session.depth = event.delegationDepth
        continue
      }
      if (event.type === 'session/title') {
        if (event.data && typeof event.data.title === 'string' && event.data.title.trim() !== '') title = event.data.title.trim()
        continue
      }
      const parsed = usageEventFields(event)
      if (parsed === null) continue
      const { at, usage: u, provider, model } = parsed
      if (Number.isInteger(event.seq) && event.seq > usageSeq) usageSeq = event.seq
      recordUsage(session, at, u, provider, model, holidays, priceHistory, unpricedModels)
      events += 1
      yearsSeen.add(beijingYear(at))
    }
  }
  try {
    const info = await stat(log.file)
    session.lastAt = new Date(info.mtimeMs).toISOString()
  } catch {
    session.lastAt = null
  }
  if (createdAtRaw !== null) session.createdAt = new Date(createdAtRaw).toISOString()
  session.title = title
  session.usageSeq = usageSeq
  finalizeTotal(session)
  return {
    session,
    bytes: buffer.length,
    events,
    skipped,
    torn: framing.tornStart !== undefined,
    warnings: [],
  }
}

const scanLedger = async () => {
  const startedAt = Date.now()
  const prices = await readPrices()
  const priceHistory = await ensurePriceHistory(prices)
  const holidays = await readHolidays()
  const index = await readWorkspaceIndex()
  const listing = await readSessionDirs()
  const sessions = {}
  const warnings = []
  const yearsSeen = new Set()
  const unpricedModels = new Set()
  let files = 0
  let events = 0
  let skipped = 0
  let torn = 0

  if (listing.error !== null) warnings.push('会话目录读取失败：' + listing.error)

  for (const entry of listing.entries) {
    let result = null
    let session = null
    let bytes = 0
    if (entry.file !== null) {
      files += 1
      try {
        result = await scanSessionFile(entry, holidays, priceHistory, yearsSeen, unpricedModels)
      } catch (error) {
        warnings.push('会话日志失败（' + entry.group + '/' + entry.dirName + '）：' + String((error && error.message) || error))
      }
      if (result) {
        events += result.events
        skipped += result.skipped
        if (result.torn) torn += 1
        warnings.push(...result.warnings)
        bytes = Number.isFinite(result.bytes) ? result.bytes : 0
        session = result.session
      }
    }
    if (session === null) {
      // 没有可读日志（无日志、读失败、坏 zstd）的会话也入账，只是归到异常会话。
      session = {
        id: entry.dirName,
        title: '',
        cwd: '',
        parentId: null,
        origin: '',
        depth: 0,
        createdAt: null,
        lastAt: null,
        days: {},
        issues: [],
        usageSeq: -1,
      }
      addIssue(session, entry.file === null ? 'noLog' : 'unreadable')
      try {
        const info = await stat(entry.file || entry.dirPath)
        session.lastAt = new Date(info.mtimeMs).toISOString()
      } catch {
        /* 目录也 stat 不到就留空 */
      }
      finalizeTotal(session)
    }
    if (!Array.isArray(session.issues)) session.issues = []
    const cache = await sessionCacheInfo(session.id)
    session.title = cache.title || session.title || ''
    if (!session.cwd && cache.cwd) session.cwd = cache.cwd
    if (session.createdAt === null && cache.createdAt !== null) session.createdAt = new Date(cache.createdAt).toISOString()
    session.archived = index.archived.has(session.id)

    const blank = session.total.calls === 0 && (
      cache.blank === true || (cache.turns === 0 && bytes < 2048) || session.title === ''
    )
    if (blank) addIssue(session, 'blank')
    else if (session.title === '') addIssue(session, 'untitled')

    if (session.cwd === '') {
      addIssue(session, 'cwdMissing')
    } else {
      try {
        const info = await stat(session.cwd)
        if (!info.isDirectory()) addIssue(session, 'cwdMissing')
      } catch {
        addIssue(session, 'cwdMissing')
      }
    }

    const topLevel = !session.parentId && session.origin !== 'subagent'
    if (index.error === null && topLevel && !index.indexed.has(session.id) && !index.archived.has(session.id)) {
      addIssue(session, 'unregistered')
    }
    sessions[session.id] = session
  }

  for (const session of Object.values(sessions)) {
    if (session.parentId && !sessions[session.parentId]) addIssue(session, 'orphan')
  }

  if (index.error !== null) warnings.push('workspace.json 读取失败（' + index.error + '）：本次未判断是否未登记')
  if (holidays.error !== null) {
    warnings.push('节假日表读取失败（' + holidays.error + '）：法定节假日按工作日计价')
  } else {
    for (const year of [...yearsSeen].sort()) {
      if (!holidays.years.has(year)) warnings.push('节假日表未收录 ' + year + ' 年：该年工作日按高峰计价，请更新 holidays.json')
    }
  }
  if (unpricedModels.size > 0) {
    warnings.push('未定价模型：' + [...unpricedModels].sort().join('、') + '（这些 token 只计入用量、未计入金额）')
  }

  const ledger = {
    version: COST_LEDGER_VERSION,
    computedAt: new Date().toISOString(),
    priceFetchedAt: typeof prices.fetchedAt === 'string' ? prices.fetchedAt : null,
    meta: {
      files,
      sessions: Object.keys(sessions).length,
      events,
      skipped,
      torn,
      durationMs: Date.now() - startedAt,
      warnings,
    },
    sessions,
  }
  await writeJsonAtomic(ledgerFile(), ledger)
  return ledger
}

// 全量重算与事件流写的是同一个 ledger.json，统一排队，防止后写覆盖先写。
let costLedgerQueue = Promise.resolve()
const queueLedger = (task) => {
  const run = costLedgerQueue.then(task, task)
  costLedgerQueue = run.then(() => undefined, () => undefined)
  return run
}

const applySessionEvent = async (sessionId, header, event, usage) => {
  const ledger = await readLedger()
  if (ledger === null || Number(ledger.version || 0) < COST_LEDGER_VERSION) return false

  if (event.type === 'session/title') {
    const session = ledger.sessions[sessionId]
    if (!session || !event.data || typeof event.data.title !== 'string') return false
    const title = event.data.title.trim()
    if (title === '' || session.title === title) return false
    session.title = title
    await writeJsonAtomic(ledgerFile(), ledger)
    return true
  }

  if (!usage) return false
  let session = ledger.sessions[sessionId]
  if (!session) {
    // 新会话第一次有消耗时补一条最小记录；标题先取投影缓存，后续 session/title 会再更新。
    const cache = await sessionCacheInfo(sessionId)
    const info = header && typeof header === 'object' ? header : {}
    const createdRaw = typeof info.createdAt === 'number' ? info.createdAt : cache.createdAt
    session = {
      id: sessionId,
      title: cache.title || '',
      cwd: (typeof info.cwd === 'string' && info.cwd) ? info.cwd : (cache.cwd || ''),
      parentId: (typeof info.parentSession === 'string' && info.parentSession) ? info.parentSession : null,
      origin: typeof info.origin === 'string' ? info.origin : '',
      depth: typeof info.delegationDepth === 'number' ? info.delegationDepth : 0,
      createdAt: typeof createdRaw === 'number' ? new Date(createdRaw).toISOString() : null,
      lastAt: null,
      days: {},
      issues: [],
      archived: false,
      usageSeq: -1,
    }
    ledger.sessions[sessionId] = session
  }
  if (!Number.isInteger(event.seq)) return false
  if (!Number.isInteger(session.usageSeq)) return false
  if (event.seq <= session.usageSeq) return false

  const prices = await readPrices()
  const priceHistory = await ensurePriceHistory(prices)
  const holidays = await readHolidays()
  recordUsage(session, usage.at, usage.usage, usage.provider, usage.model, holidays, priceHistory, null)
  session.usageSeq = event.seq
  if (!session.lastAt || usage.at > Date.parse(session.lastAt)) {
    session.lastAt = new Date(usage.at).toISOString()
  }
  finalizeTotal(session)
  await writeJsonAtomic(ledgerFile(), ledger)
  return true
}

export const inject = ['webServer']

export function apply(ctx) {
  const reposCache = new Map()
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: WRITE_PATH,
    handler: async (req, res) => {
      if (req.method !== 'POST') {
        res.writeHead(405, { allow: 'POST' })
        res.end()
        return
      }
      if (req.headers[HEADER] !== '1' || !String(req.headers['content-type'] || '').startsWith('application/json')) {
        sendJson(res, 415, { ok: false, code: 'unsupported', message: '需要 JSON 请求体和自定义请求头' })
        return
      }

      let payload
      try {
        payload = JSON.parse(await readBody(req))
      } catch (error) {
        sendJson(res, 400, { ok: false, code: error?.code || 'bad-body', message: String(error?.message || error) })
        return
      }

      const target = typeof payload?.path === 'string' ? payload.path : ''
      const content = typeof payload?.content === 'string' ? payload.content : null
      if (target === '' || target.includes('\0') || content === null) {
        sendJson(res, 400, { ok: false, code: 'bad-request', message: '需要 path 与 content' })
        return
      }

      let info
      try {
        info = await stat(target)
      } catch {
        sendJson(res, 404, { ok: false, code: 'not-found', message: '文件不存在，不新建' })
        return
      }
      if (!info.isFile()) {
        sendJson(res, 400, { ok: false, code: 'not-a-file', message: '目标不是普通文件' })
        return
      }
      try {
        await access(target, fsConstants.W_OK)
      } catch {
        sendJson(res, 403, { ok: false, code: 'read-only', message: '文件不可写' })
        return
      }

      // 就地改写：不做 temp+rename。rename 会把目标换成临时文件的 ACL/属性，
      // 跨卷还会 EXDEV；文本文件不大，直接覆盖的收益比"原子改名"更实在。
      try {
        await writeFile(target, content, 'utf8')
      } catch (error) {
        sendJson(res, 500, { ok: false, code: 'write-failed', message: String(error?.message || error) })
        return
      }

      const after = await stat(target).catch(() => undefined)
      sendJson(res, 200, {
        ok: true,
        bytes: Buffer.byteLength(content, 'utf8'),
        mtime: after ? after.mtimeMs : null,
      })
    },
  }), 'rightbar-browsers: write route')

  // 只读直出：给「在浏览器中打开」用（HTML 也走这里）。
  // 响应带 CSP sandbox —— 同源直出的页面会继承 GUI 的 origin，sandbox 把它降成
  // 不透明源：脚本照跑（allow-scripts），但读不到 GUI 的同源数据，也拿不到 opener。
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: RAW_PATH,
    handler: async (req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { allow: 'GET, HEAD' })
        res.end()
        return
      }
      const url = new URL(req.url || RAW_PATH, 'http://localhost')
      const target = url.searchParams.get('path') || ''
      if (target === '' || target.includes('\0')) {
        res.writeHead(400)
        res.end('bad path')
        return
      }
      let info
      try {
        info = await stat(target)
      } catch {
        res.writeHead(404)
        res.end()
        return
      }
      if (!info.isFile()) {
        res.writeHead(400)
        res.end('not a file')
        return
      }
      if (info.size > MAX_RAW_BYTES) {
        res.writeHead(413)
        res.end('too large')
        return
      }
      const type = MIME[extname(target).toLowerCase()] || 'application/octet-stream'
      const data = await readFile(target)
      res.writeHead(200, {
        'content-type': type,
        'content-length': data.length,
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        'content-security-policy': 'sandbox allow-scripts allow-popups allow-forms allow-modals',
      })
      res.end(req.method === 'HEAD' ? undefined : data)
    },
  }), 'rightbar-browsers: raw route')

  // ---------- 第二档：GitHub 仓库浏览 ----------
  // 读路由也带 x-rightbar-browsers 头：跨站页面不能不经预检直接打过来。
  // token 只在宿主半边用，响应里永远不回 token。
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: REPOS_PATH,
    handler: async (req, res) => {
      if (req.method !== 'GET') {
        res.writeHead(405, { allow: 'GET' })
        res.end()
        return
      }
      if (req.headers[HEADER] !== '1') {
        sendJson(res, 415, { ok: false, code: 'unsupported', message: '缺少 x-rightbar-browsers 头' })
        return
      }
      if (githubToken() === '') {
        sendJson(res, 503, {
          ok: false,
          code: 'no-token',
          message: '未配置 GITHUB_TOKEN（User 级环境变量；设好后重启 DSH Desktop）',
        })
        return
      }
      const url = new URL(req.url || REPOS_PATH, 'http://localhost')
      const view = url.searchParams.get('view') === 'starred' ? 'starred' : 'owned'
      const cache = reposCache.get(view)
      if (url.searchParams.get('refresh') !== '1' && cache && Date.now() - cache.at < REPOS_CACHE_MS) {
        sendJson(res, 200, { ok: true, repos: cache.repos, cached: true, at: cache.at })
        return
      }
      const repos = []
      for (let page = 1; page <= GITHUB_MAX_PAGES; page += 1) {
        const pathname = view === 'starred'
          ? '/user/starred?per_page=' + GITHUB_PER_PAGE + '&sort=updated&page=' + page
          : '/user/repos?per_page=' + GITHUB_PER_PAGE + '&sort=updated&affiliation=owner&page=' + page
        const { error, data } = await githubFetch(pathname)
        if (error) {
          sendJson(res, 502, { ok: false, code: 'github', message: error })
          return
        }
        if (!Array.isArray(data)) {
          sendJson(res, 502, { ok: false, code: 'github', message: 'GitHub 返回了意外的格式' })
          return
        }
        repos.push(...data.map(slimRepo))
        if (data.length < GITHUB_PER_PAGE) break
      }
      const at = Date.now()
      reposCache.set(view, { at, repos })
      sendJson(res, 200, { ok: true, repos, cached: false, at })
    },
  }), 'rightbar-browsers: repos route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: GROUPS_PATH,
    handler: async (req, res) => {
      if (req.method === 'POST') {
        if (req.headers[HEADER] !== '1' || !String(req.headers['content-type'] || '').startsWith('application/json')) {
          sendJson(res, 415, { ok: false, code: 'unsupported', message: '需要 JSON 请求体和自定义请求头' })
          return
        }
        let payload
        try {
          payload = JSON.parse(await readBody(req))
        } catch (error) {
          sendJson(res, 400, { ok: false, code: error?.code || 'bad-body', message: String(error?.message || error) })
          return
        }
        const groups = sanitizeGroups(payload && payload.groups)
        try {
          await writeGroups(groups)
        } catch (error) {
          sendJson(res, 500, { ok: false, code: 'write-failed', message: String(error?.message || error) })
          return
        }
        sendJson(res, 200, { ok: true, groups })
        return
      }
      if (req.method !== 'GET') {
        res.writeHead(405, { allow: 'GET, POST' })
        res.end()
        return
      }
      if (req.headers[HEADER] !== '1') {
        sendJson(res, 415, { ok: false, code: 'unsupported', message: '缺少 x-rightbar-browsers 头' })
        return
      }
      sendJson(res, 200, { ok: true, groups: await readGroups() })
    },
  }), 'rightbar-browsers: groups route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: REPO_PATH,
    handler: async (req, res) => {
      if (req.method !== 'POST') {
        res.writeHead(405, { allow: 'POST' })
        res.end()
        return
      }
      if (req.headers[HEADER] !== '1' || !String(req.headers['content-type'] || '').startsWith('application/json')) {
        sendJson(res, 415, { ok: false, code: 'unsupported', message: '需要 JSON 请求体和自定义请求头' })
        return
      }
      if (githubToken() === '') {
        sendJson(res, 503, { ok: false, code: 'no-token', message: '未配置 GITHUB_TOKEN' })
        return
      }
      let payload
      try {
        payload = JSON.parse(await readBody(req))
      } catch (error) {
        sendJson(res, 400, { ok: false, code: error?.code || 'bad-body', message: String(error?.message || error) })
        return
      }
      const fullName = String((payload && payload.fullName) || '').trim()
      const parts = fullName.split('/')
      const nameOk = parts.length === 2 && parts.every((part) =>
        part !== '' && part !== '.' && part !== '..' && /^[A-Za-z0-9_.-]+$/.test(part))
      if (!nameOk) {
        sendJson(res, 400, { ok: false, code: 'bad-repo', message: '仓库名不合法' })
        return
      }
      const patch = {}
      if (payload.action === 'set-private') patch.private = payload.value === true
      else if (payload.action === 'set-archived') patch.archived = payload.value === true
      else {
        sendJson(res, 400, { ok: false, code: 'bad-action', message: '只支持 set-private / set-archived' })
        return
      }
      const { error, data } = await githubFetch('/repos/' + fullName, { method: 'PATCH', body: patch })
      if (error) {
        sendJson(res, 502, { ok: false, code: 'github', message: error })
        return
      }
      sendJson(res, 200, { ok: true, repo: slimRepo(data) })
    },
  }), 'rightbar-browsers: repo route')

  // ---------- 第三档：会话费用账本（全量刷新 / session/event 增量） ----------
  // 后台长动作一次只允许一个；没有定时器，也没有自动扫描。
  let costBusy = false

  // 会话每提交一条事件，账本只增量记这一条；不再等任务结束扫日志。
  // 事件在提交后发出，seq 单调递增，重复投递由 usageSeq 挡住。
  ctx.on('session/event', (session, event) => {
    if (!session || typeof session.id !== 'string') return
    const isUsage = event.type === 'assistant/message' || event.type === 'compaction/summary'
    if (!isUsage && event.type !== 'session/title') return
    const usage = isUsage ? usageEventFields(event) : null
    if (isUsage && usage === null) return
    const header = session.header
    void queueLedger(() => applySessionEvent(session.id, header, event, usage))
      .catch((error) => {
        console.error('[rightbar-browsers] session/event 入账失败：', error)
      })
  })

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: LEDGER_PATH,
    handler: async (req, res) => {
      if (req.method === 'GET') {
        if (req.headers[HEADER] !== '1') {
          sendJson(res, 415, { ok: false, code: 'unsupported', message: '缺少 x-rightbar-browsers 头' })
          return
        }
        await costLedgerQueue
        sendJson(res, 200, { ok: true, ledger: await readLedger(), prices: await readPrices() })
        return
      }
      if (req.method !== 'POST') {
        res.writeHead(405, { allow: 'GET, POST' })
        res.end()
        return
      }
      if (req.headers[HEADER] !== '1') {
        sendJson(res, 415, { ok: false, code: 'unsupported', message: '缺少 x-rightbar-browsers 头' })
        return
      }
      if (costBusy) {
        sendJson(res, 409, { ok: false, code: 'busy', message: '正在计算，稍后再试' })
        return
      }
      costBusy = true
      try {
        const ledger = await queueLedger(() => scanLedger())
        sendJson(res, 200, { ok: true, ledger, prices: await readPrices() })
      } catch (error) {
        sendJson(res, 500, { ok: false, code: 'scan-failed', message: String((error && error.message) || error) })
      } finally {
        costBusy = false
      }
    },
  }), 'rightbar-browsers: ledger route')

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: PRICES_PATH,
    handler: async (req, res) => {
      if (req.method !== 'POST') {
        res.writeHead(405, { allow: 'POST' })
        res.end()
        return
      }
      if (req.headers[HEADER] !== '1') {
        sendJson(res, 415, { ok: false, code: 'unsupported', message: '缺少 x-rightbar-browsers 头' })
        return
      }
      if (costBusy) {
        sendJson(res, 409, { ok: false, code: 'busy', message: '正在计算，稍后再试' })
        return
      }
      costBusy = true
      try {
        // 先把当前价表存成历史，避免下一次抓取直接覆盖旧价、旧账失去当时的价格。
        await ensurePriceHistory(await readPrices())
        const prices = await fetchOfficialPrices()
        await writeJsonAtomic(pricesFile(), prices)
        await ensurePriceHistory(prices)
        sendJson(res, 200, { ok: true, prices })
      } catch (error) {
        sendJson(res, 502, { ok: false, code: 'price-sync-failed', message: String((error && error.message) || error) })
      } finally {
        costBusy = false
      }
    },
  }), 'rightbar-browsers: prices route')
}
