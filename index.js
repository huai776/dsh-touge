/**
 * dsh-touge — 头歌（EduCoder）学习进度面板的 Host 半边。
 *
 * It owns the only network path to `data.educoder.net` and exposes it as five
 * same-origin JSON routes on the local web server. The Client half is a
 * Settings page that renders them; nothing is submitted to the platform.
 *
 * Routes (all same-origin, all read-only except `login`, which only writes the
 * local session cache):
 *
 *   GET  /dsh-touge/status    account + session state
 *   POST /dsh-touge/login     { login, password }
 *   GET  /dsh-touge/overview  courses, homeworks, counts (?refresh=1)
 *   GET  /dsh-touge/homework  one homework's challenge walk (?id=&refresh=1)
 *   GET  /dsh-touge/task      one challenge + its code (?gid=&hw=&refresh=1)
 *
 * @module dsh-touge
 */

import { EducoderError } from './lib/api.js'
import { EducoderView } from './lib/view.js'

export const name = 'touge'

/** The browser carrier must exist; without it there is no page to serve. */
export const inject = ['webServer']

const PREFIX = '/dsh-touge'

/** Title that identifies the one daily task this plugin owns. */
const TIMER_TITLE = '头歌作业检测'

/** The schedule service wants HH:MM:SS; the page's <input type=time> sends HH:MM. */
function normalizeTime(raw) {
  const value = String(raw ?? '').trim()
  const match = /^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(value)
  if (match === null) throw new EducoderError('检测时间应为 HH:MM', 'BAD_INPUT')
  const hour = String(Number(match[1])).padStart(2, '0')
  return `${hour}:${match[2]}:${match[3] ?? '00'}`
}

/** Write one JSON response. */
function sendJson(response, status, payload) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  response.end(JSON.stringify(payload))
}

/**
 * Map a thrown error onto an HTTP status and a machine-readable code, so the
 * page can tell "sign in again" from "the platform is unhappy".
 */
function sendFailure(response, error) {
  if (error instanceof EducoderError) {
    const status = error.code === 'NO_AUTH' || error.code === 'SESSION_EXPIRED'
      ? 401
      : error.code === 'NOT_FOUND'
        ? 404
        : error.code === 'BAD_INPUT'
          ? 400
          : error.code === 'BAD_CREDENTIALS' || error.code === 'UNBOUND_ACCOUNT'
            ? 403
            : 502
    sendJson(response, status, { error: error.message, code: error.code })
    return
  }
  sendJson(response, 500, {
    error: `未预期的错误：${error?.message ?? String(error)}`,
    code: 'INTERNAL',
  })
}

/**
 * A mutating request must come from this same origin. An absent `Origin` means
 * the caller is not a page (the Desktop proxy strips it), which is accepted the
 * same way the shipped market routes accept it.
 */
function sameOrigin(request) {
  const origin = request.headers.origin
  if (origin === undefined) return true
  try {
    return new URL(origin).host === request.headers.host
  } catch {
    return false
  }
}

/** Read a small JSON body. */
async function readJson(request, limit = 8192) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > limit) throw new EducoderError('请求体过大', 'BAD_INPUT')
    chunks.push(buffer)
  }
  if (chunks.length === 0) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new EducoderError('请求体不是合法 JSON', 'BAD_INPUT')
  }
}

/** The parsed query string of one request. */
function queryOf(request) {
  return new URL(request.url ?? '/', 'http://localhost').searchParams
}

/** `?refresh=1` bypasses the panel cache. */
function wantsRefresh(params) {
  const value = params.get('refresh')
  return value === '1' || value === 'true'
}

/**
 * Register the dashboard routes.
 * @param {any} ctx - plugin context.
 * @param {any} config - row configuration from `cordis.patch.yml`.
 */
export function apply(ctx, config = {}) {
  const view = new EducoderView({
    login: config.login ?? '',
    password: config.password ?? '',
    sessionFile: config.sessionFile || '',
    requestTimeoutSec: config.requestTimeoutSec ?? 30,
    cacheTtlSec: config.cacheTtlSec ?? 120,
    hackScanFrom: config.hackScanFrom ?? 0,
    hackScanTo: config.hackScanTo ?? 0,
  })

  /** Pick the task this control drives: ours, else the user's existing 头歌 task. */
function pickTimerTask(catalog) {
  const ours = catalog.find(entry => entry.title === TIMER_TITLE) ?? null
  if (ours !== null) return { task: ours, owned: true }
  // The profile may already carry a hand-written 头歌 check (usually an RRULE
  // every day); that one is the user's, so only its timing may be adjusted.
  const foreign = catalog.find(entry => entry.status === 'active'
    && String(entry.title ?? '').includes('头歌')
    && ['daily', 'weekly', 'cron', 'rrule'].includes(entry.kind)) ?? null
  if (foreign !== null) return { task: foreign, owned: false }
  return { task: null, owned: true }
}

/** HH:MM for the control: a daily task states it, others imply it by next run. */
function timeLabelOf(task) {
  if (task?.kind === 'daily') return String(task.time).slice(0, 5)
  if (typeof task?.scheduledAt === 'string') {
    const at = new Date(task.scheduledAt)
    if (!Number.isNaN(at.getTime())) {
      const pad = value => String(value).padStart(2, '0')
      return `${pad(at.getHours())}:${pad(at.getMinutes())}`
    }
  }
  return null
}

/** The scheduling service is optional: without it the button still works. */
  const scheduleOf = () => {
    const service = ctx.get('schedule')
    if (service === undefined) {
      throw new EducoderError('当前 profile 没有启用定时任务服务（schedule），无法安排检测时间', 'NO_SCHEDULE')
    }
    return service
  }

  /** A `new_once` destination in this profile's default workspace. */
  const targetOf = () => {
    let cwd
    try {
      cwd = ctx.get('workingDirectory')?.defaultDirectory
    } catch {
      cwd = undefined
    }
    return cwd === undefined ? { kind: 'new_once' } : { kind: 'new_once', create: { cwd } }
  }

  /** Read the one task this plugin owns, without activating any Session. */
  const timerState = async () => {
    const service = ctx.get('schedule')
    if (service === undefined) return { available: false, enabled: false, time: null, timeZone: null, nextRun: null }
    try {
      const catalog = await service.catalog()
      const picked = pickTimerTask(catalog)
      const task = picked.task
      return {
        available: true,
        enabled: task !== null && task.status === 'active',
        time: timeLabelOf(task),
        timeZone: task?.kind === 'daily' ? task.timeZone : null,
        nextRun: task?.scheduledAt ?? null,
        id: task?.id ?? null,
        owned: picked.owned,
        title: task?.title ?? null,
      }
    } catch {
      return { available: false, enabled: false, time: null, timeZone: null, nextRun: null }
    }
  }

  const routes = [
    {
      kind: 'exact',
      path: `${PREFIX}/status`,
      handler: async (request, response) => {
        if (request.method !== 'GET') {
          response.writeHead(405, { allow: 'GET' })
          response.end()
          return
        }
        try {
          sendJson(response, 200, await view.status())
        } catch (error) {
          sendFailure(response, error)
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/login`,
      handler: async (request, response) => {
        if (request.method !== 'POST') {
          response.writeHead(405, { allow: 'POST' })
          response.end()
          return
        }
        if (!sameOrigin(request)) {
          sendJson(response, 403, { error: '拒绝跨站请求', code: 'CROSS_ORIGIN' })
          return
        }
        try {
          const body = await readJson(request)
          sendJson(response, 200, await view.login(body.login, body.password))
        } catch (error) {
          sendFailure(response, error)
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/overview`,
      handler: async (request, response) => {
        if (request.method !== 'GET') {
          response.writeHead(405, { allow: 'GET' })
          response.end()
          return
        }
        try {
          sendJson(response, 200, await view.overview(wantsRefresh(queryOf(request))))
        } catch (error) {
          sendFailure(response, error)
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/homework`,
      handler: async (request, response) => {
        if (request.method !== 'GET') {
          response.writeHead(405, { allow: 'GET' })
          response.end()
          return
        }
        try {
          const params = queryOf(request)
          sendJson(response, 200, await view.homework(params.get('id'), wantsRefresh(params)))
        } catch (error) {
          sendFailure(response, error)
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/task`,
      handler: async (request, response) => {
        if (request.method !== 'GET') {
          response.writeHead(405, { allow: 'GET' })
          response.end()
          return
        }
        try {
          const params = queryOf(request)
          sendJson(response, 200, await view.task(
            params.get('gid'),
            params.get('hw'),
            wantsRefresh(params),
          ))
        } catch (error) {
          sendFailure(response, error)
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/programming`,
      handler: async (request, response) => {
        if (request.method !== 'GET') {
          response.writeHead(405, { allow: 'GET' })
          response.end()
          return
        }
        try {
          const params = queryOf(request)
          sendJson(response, 200, await view.programming(wantsRefresh(params)))
        } catch (error) {
          sendFailure(response, error)
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/problem`,
      handler: async (request, response) => {
        if (request.method !== 'GET') {
          response.writeHead(405, { allow: 'GET' })
          response.end()
          return
        }
        try {
          const params = queryOf(request)
          sendJson(response, 200, await view.problem(
            params.get('hw'),
            params.get('id'),
            { readCode: params.get('read') === '1' },
          ))
        } catch (error) {
          sendFailure(response, error)
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/run`,
      handler: async (request, response) => {
        if (request.method !== 'POST') {
          response.writeHead(405, { allow: 'POST' })
          response.end()
          return
        }
        if (!sameOrigin(request)) {
          sendJson(response, 403, { error: '拒绝跨站请求', code: 'CROSS_ORIGIN' })
          return
        }
        try {
          const body = await readJson(request)
          const scope = body.scope === 'labs' || body.scope === 'hacks' ? body.scope : 'all'
          const dryRun = body.dryRun === true
          const target = await view.unfinished()
          const labs = scope === 'hacks' ? [] : target.labs
          const hacks = scope === 'labs' ? [] : target.hacks
          if (!dryRun && labs.length === 0 && hacks.length === 0) {
            sendJson(response, 200, { ok: false, reason: 'nothing', labs: 0, hacks: 0 })
            return
          }
          const service = scheduleOf()
          // One delivery, two seconds out: the task ends itself after it fires,
          // so pressing the button again just queues another run. A dry run
          // proves the same request shape and is removed before it can deliver.
          const task = await service.create({
            title: dryRun ? '头歌作业收尾（自检）' : '头歌作业收尾',
            prompt: view.solvePrompt({ ...target, labs, hacks }),
            timing: { kind: 'after', after_seconds: dryRun ? 3600 : 2 },
            target: targetOf(),
          })
          if (dryRun) {
            await service.edit({ id: task.id, action: 'delete' })
            sendJson(response, 200, { ok: true, dryRun: true, labs: labs.length, hacks: hacks.length })
            return
          }
          sendJson(response, 200, {
            ok: true,
            taskId: task?.id ?? null,
            labs: labs.length,
            hacks: hacks.length,
            scheduledAt: task?.scheduledAt ?? null,
          })
        } catch (error) {
          sendFailure(response, error)
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/timer`,
      handler: async (request, response) => {
        if (request.method === 'GET') {
          try {
            sendJson(response, 200, await timerState())
          } catch (error) {
            sendFailure(response, error)
          }
          return
        }
        if (request.method !== 'POST') {
          response.writeHead(405, { allow: 'GET, POST' })
          response.end()
          return
        }
        if (!sameOrigin(request)) {
          sendJson(response, 403, { error: '拒绝跨站请求', code: 'CROSS_ORIGIN' })
          return
        }
        try {
          const body = await readJson(request)
          const enabled = body.enabled === true
          const timeZone = String(body.timeZone ?? '') || 'Asia/Shanghai'
          const time = enabled ? normalizeTime(body.time) : null
          const service = scheduleOf()
          const catalog = await service.catalog()
          const picked = pickTimerTask(catalog)
          const existing = picked.task

          if (!enabled) {
            if (existing !== null && !picked.owned) {
              throw new EducoderError('这条检测任务不是本插件创建的，请到「定时任务」里自己关闭', 'FOREIGN_TASK')
            }
            if (existing !== null) await service.edit({ id: existing.id, action: 'delete' })
            sendJson(response, 200, await timerState())
            return
          }

          const timing = { kind: 'daily', daily: { time, time_zone: timeZone } }
          if (existing !== null) {
            // Adjusting the user's own task must leave its prompt and target alone.
            await service.edit({
              id: existing.id,
              action: 'update',
              patch: picked.owned
                ? { timing, prompt: view.timerPrompt(), target: targetOf(), active: true }
                : { timing },
            })
          } else {
            await service.create({
              title: TIMER_TITLE,
              prompt: view.timerPrompt(),
              timing,
              target: targetOf(),
            })
          }
          sendJson(response, 200, await timerState())
        } catch (error) {
          sendFailure(response, error)
        }
      },
    },
  ]

  ctx.effect(() => {
    const disposers = routes.map(route => ctx.webServer.register(route))
    return () => {
      for (const dispose of disposers) dispose()
    }
  }, 'dsh-touge: HTTP routes')
}