/**
 * The dashboard's data layer.
 *
 * Reads the same Educoder JSON API the platform's own SPA uses, through the
 * vendored `api.js` client, and shapes the payloads for one settings page:
 * a course list with per-homework completion, the challenge walk of one
 * homework, and one challenge's statement plus the code files it stores.
 *
 * Nothing here writes to the platform: no submit, no save, no grading. A
 * missing or expired session is surfaced as `NO_AUTH` / `SESSION_EXPIRED`
 * rather than retried silently against the wrong account.
 *
 * @module dsh-touge/lib/view
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import {
  DEFAULT_BASE_URL,
  DEFAULT_SESSION_FILE,
  EducoderClient,
  EducoderError,
  SessionExpiredError,
  SessionStore,
  splitPaths,
  statementOf,
  stripHtml,
  verdictOf,
} from './api.js'

/** Challenge and statement text can carry whole notebooks; keep one response sane. */
const MAX_FILE_BYTES = 256 * 1024
const MAX_FILES = 8

/** How far around the account's homework ids to look for programming assignments. */
const HACK_SPAN_BACK = 500
const HACK_SPAN_FORWARD = 400
const HACK_CONCURRENCY = 8
const PROGRAMMING_TTL_MS = 12 * 60 * 60 * 1000

/** Languages tried when reading a programming assignment's saved code. */
const HACK_LANGUAGES = ['c', 'python', 'cpp', 'java']

/** Template markers: a file that still holds these has no answer written into it. */
const TEMPLATE_RE = /(请按题目要求|请于此处开始编程|请在此处|在此填写|请在此完成)/

/** Whether one answer file still looks like the platform's untouched template. */
function looksUnfilled(text) {
  const meaningful = String(text).split('\n').filter(line => {
    const trimmed = line.trim()
    return trimmed !== '' && !trimmed.startsWith('#') && !trimmed.startsWith('//')
  })
  return meaningful.length === 0 || TEMPLATE_RE.test(String(text))
}

/** Mask an account for display: 197****9420. */
function maskLogin(login) {
  const raw = String(login ?? '')
  if (raw.length < 7) return raw
  return `${raw.slice(0, 3)}****${raw.slice(-4)}`
}

/** Strip Markdown image syntax, which would render as a broken <img> here. */
function dropImages(text) {
  return String(text ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[TOC\]/gi, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export class EducoderView {
  /**
   * @param {object} options
   * @param {string} [options.login] - phone/email/username.
   * @param {string} [options.password] - password used only when no session is cached.
   * @param {string} [options.sessionFile] - session cache path.
   * @param {string} [options.baseUrl] - API origin.
   * @param {number} [options.requestTimeoutSec] - per-request ceiling.
   * @param {number} [options.cacheTtlSec] - panel cache lifetime.
   */
  constructor(options = {}) {
    this.account = String(options.login ?? '')
    this.secret = String(options.password ?? '')
    this.sessionFile = options.sessionFile || DEFAULT_SESSION_FILE
    this.baseUrl = options.baseUrl || DEFAULT_BASE_URL
    this.ttlMs = Math.max(0, Number(options.cacheTtlSec ?? 120)) * 1000
    this.store = new SessionStore(this.sessionFile)
    this.client = new EducoderClient({
      baseUrl: this.baseUrl,
      requestTimeoutMs: Math.max(5, Number(options.requestTimeoutSec ?? 30)) * 1000,
    })
    /** @type {Map<string, {at: number, value: any}>} */
    this.memo = new Map()
    /** Raw homework rows, which carry the shixun identifiers the walk needs. */
    this.rawHomeworks = new Map()
    this.connected = false
    /** Programming-assignment scan window; 0 means "derive from the homework ids". */
    this.hackScanFrom = Math.max(0, Number(options.hackScanFrom ?? 0))
    this.hackScanTo = Math.max(0, Number(options.hackScanTo ?? 0))
    this.programmingFile = path.join(path.dirname(this.sessionFile), 'programming-cache.json')
    /** One in-flight scan, shared by every poll so a reload does not restart it. */
    this.scan = null
  }

  /** Drop every cached payload (used by the refresh action). */
  clear() {
    this.memo.clear()
    this.rawHomeworks.clear()
  }

  /**
   * Read a memoised value, or compute and store it.
   * @template T
   * @param {string} key
   * @param {number} ttlMs
   * @param {() => Promise<T>} compute
   * @param {boolean} [refresh]
   * @returns {Promise<T>}
   */
  async cached(key, ttlMs, compute, refresh = false) {
    const hit = this.memo.get(key)
    if (!refresh && hit !== undefined && Date.now() - hit.at < ttlMs) return hit.value
    const value = await compute()
    this.memo.set(key, { at: Date.now(), value })
    return value
  }

  /** Adopt the cached session, or sign in with the configured credentials. */
  async ensureAuth() {
    if (this.connected) return
    if (await this.client.loadSession(this.store)) {
      this.connected = true
      return
    }
    await this.signIn(this.account, this.secret)
  }

  /** Sign in, cache the cookies, and drop payloads keyed to the old session. */
  async signIn(login, password) {
    if (!login || !password) {
      throw new EducoderError('还没有登录头歌：请填写手机号和密码后登录', 'NO_AUTH')
    }
    await this.client.login(login, password, this.store)
    this.connected = true
    this.account = String(login)
    this.secret = String(password)
    this.clear()
  }

  /**
   * Run one authenticated read, re-signing in once when the cached session died.
   * @template T
   * @param {() => Promise<T>} run
   * @returns {Promise<T>}
   */
  async withAuth(run) {
    await this.ensureAuth()
    try {
      return await run()
    } catch (error) {
      if (!(error instanceof SessionExpiredError)) throw error
      this.connected = false
      await this.signIn(this.account, this.secret)
      return run()
    }
  }

  /** Account state for the page header. Never proves the session is accepted. */
  async status() {
    const cached = await this.store.load()
    return {
      authenticated: cached !== null,
      account: cached?.zzud ?? '',
      loginHint: maskLogin(this.account),
      // The configured account prefills the login row; the password never leaves
      // the host, so an expired session asks for it again in the page.
      suggestLogin: this.account,
      hasCredentials: Boolean(this.account && this.secret),
      sessionFile: this.sessionFile,
    }
  }

  /** Sign in from the page. */
  async login(login, password) {
    const account = String(login ?? '').trim()
    const secret = String(password ?? '')
    if (account === '' || secret === '') {
      throw new EducoderError('手机号和密码都不能为空', 'BAD_INPUT')
    }
    await this.signIn(account, secret)
    return { ...(await this.status()), account: this.client.zzud }
  }

  /**
   * Every course with its homeworks and completion counts.
   *
   * `finished_challenge_count` is what the course list already reports, so this
   * needs one request per course and never walks a challenge.
   *
   * @param {boolean} [refresh]
   */
  async overview(refresh = false) {
    return this.withAuth(() => this.cached('overview', this.ttlMs, async () => {
      const courses = await this.client.courses()
      const shaped = []
      const totals = { challenges: 0, passed: 0, homeworks: 0, finishedHomeworks: 0 }

      for (const course of courses) {
        const identifier = course?.identifier
        if (!identifier) continue
        let homeworks = []
        let failure = null
        try {
          homeworks = await this.client.homeworks(identifier)
        } catch (error) {
          if (error instanceof SessionExpiredError) throw error
          failure = error?.message ?? String(error)
          homeworks = []
        }
        this.rawHomeworks.set(String(identifier), homeworks)

        const items = homeworks
          .filter(item => Number(item?.challenge_count ?? 0) > 0)
          .map(item => {
            const total = Number(item?.challenge_count ?? 0)
            const passed = Math.min(total, Number(item?.finished_challenge_count ?? 0))
            return {
              id: Number(item?.homework_id),
              name: String(item?.name ?? '').trim() || `作业 ${item?.homework_id}`,
              total,
              passed,
              finished: passed >= total,
              deadline: item?.end_time ? String(item.end_time) : null,
              publishAt: item?.publish_time ? String(item.publish_time) : null,
            }
          })
          .sort((left, right) => Number(left.id) - Number(right.id))

        for (const item of items) {
          totals.challenges += item.total
          totals.passed += item.passed
          totals.homeworks += 1
          if (item.finished) totals.finishedHomeworks += 1
        }

        shaped.push({
          identifier: String(identifier),
          id: course?.id ?? null,
          name: String(course?.name ?? identifier),
          homeworks: items,
          ...(failure === null ? {} : { error: failure }),
        })
      }

      return {
        account: this.client.zzud,
        courses: shaped,
        totals,
        fetchedAt: Date.now(),
      }
    }, refresh))
  }

  /**
   * Resolve one homework row: the account's course lists are the only index the
   * platform offers, so this searches the cached overview first and only then
   * re-reads a course's list.
   * @param {number} homeworkId
   */
  async findHomework(homeworkId) {
    const wanted = Number(homeworkId)
    for (const [identifier, rows] of this.rawHomeworks) {
      const homework = rows.find(row => Number(row?.homework_id) === wanted)
      if (homework !== undefined) return { courseIdentifier: identifier, homework }
    }
    for (const course of await this.client.courses()) {
      const identifier = course?.identifier
      if (!identifier) continue
      const rows = await this.client.homeworks(identifier)
      this.rawHomeworks.set(String(identifier), rows)
      const homework = rows.find(row => Number(row?.homework_id) === wanted)
      if (homework !== undefined) return { courseIdentifier: String(identifier), homework }
    }
    return null
  }

  /** One challenge's detail, memoised so the walk and the detail view share it. */
  async detailOf(gameId, homeworkId) {
    const key = `detail:${gameId}:${homeworkId ?? ''}`
    const hit = this.memo.get(key)
    if (hit !== undefined && Date.now() - hit.at < this.ttlMs) return hit.value
    const value = await this.client.taskDetail(gameId, homeworkId)
    this.memo.set(key, { at: Date.now(), value })
    return value
  }

  /**
   * Walk one homework's challenge chain: rewind through `prev_game` to the
   * head (the entry game is the last *visited* challenge, not the first), then
   * follow `next_game` to the end.
   *
   * @param {number} homeworkId
   * @param {boolean} [refresh]
   */
  async homework(homeworkId, refresh = false) {
    const id = Number(homeworkId)
    if (!Number.isFinite(id) || id <= 0) throw new EducoderError('缺少有效的 homework id', 'BAD_INPUT')
    if (refresh) {
      for (const key of [...this.memo.keys()]) {
        if (key.includes(`:${id}`) || key === 'overview') this.memo.delete(key)
      }
    }
    return this.withAuth(() => this.cached(`homework:${id}`, this.ttlMs, async () => {
      const found = await this.findHomework(id)
      if (found === null) throw new EducoderError(`当前账号的课程里找不到 homework_id=${id} 的作业`, 'NOT_FOUND')

      const entry = await this.client.entryGame(found.homework)
      if (!entry) throw new EducoderError('无法解析这份作业的入口关卡', 'NOT_FOUND')

      // Back to the head of the chain.
      const order = []
      let cursor = String(entry)
      while (cursor && cursor !== 'null' && !order.includes(cursor) && order.length < 500) {
        order.push(cursor)
        const detail = await this.detailOf(cursor, id)
        cursor = detail?.prev_game ? String(detail.prev_game) : ''
      }
      order.reverse()

      // Forward to the tail, keeping every detail the walk already paid for.
      let tail = order[order.length - 1]
      while (tail && order.length < 500) {
        const detail = await this.detailOf(tail, id)
        const next = detail?.next_game ? String(detail.next_game) : ''
        if (!next || next === 'null' || order.includes(next)) break
        order.push(next)
        tail = next
      }

      const challenges = []
      for (let index = 0; index < order.length; index += 1) {
        const gameId = order[index]
        const detail = await this.detailOf(gameId, id)
        const challenge = detail?.challenge ?? {}
        const game = detail?.game ?? {}
        const paths = splitPaths(challenge.path)
        const chosen = Array.isArray(detail?.choose_test_cases?.test_sets)
          && detail.choose_test_cases.test_sets.length > 0
        const verdict = verdictOf(detail)
        challenges.push({
          gid: gameId,
          index: Number(challenge.position ?? index + 1) || index + 1,
          title: String(challenge.subject ?? game.name ?? `关卡 ${index + 1}`).trim(),
          passed: Boolean(verdict.passed),
          kind: chosen ? 'choice' : (paths.length > 0 ? 'code' : 'other'),
          files: paths,
          score: game.final_score ?? null,
          attempts: game.evaluate_count ?? null,
        })
      }

      const raw = found.homework
      return {
        id,
        name: String(raw?.name ?? `作业 ${id}`),
        courseIdentifier: found.courseIdentifier,
        total: Number(raw?.challenge_count ?? challenges.length) || challenges.length,
        passed: challenges.filter(item => item.passed).length,
        deadline: raw?.end_time ? String(raw.end_time) : null,
        entry,
        challenges,
        fetchedAt: Date.now(),
      }
    }, refresh))
  }

  /**
   * One challenge: statement text plus the code files the platform holds.
   *
   * @param {string} gameId
   * @param {number|null} homeworkId
   * @param {boolean} [refresh]
   */
  async task(gameId, homeworkId, refresh = false) {
    const gid = String(gameId ?? '').trim()
    if (gid === '') throw new EducoderError('缺少关卡标识 gid', 'BAD_INPUT')
    const id = homeworkId === null || homeworkId === undefined || homeworkId === ''
      ? null
      : Number(homeworkId)

    if (refresh && id !== null) this.memo.delete(`detail:${gid}:${id}`)

    return this.withAuth(async () => {
      const detail = await this.detailOf(gid, id)
      const challenge = detail?.challenge ?? {}
      const game = detail?.game ?? {}
      const verdict = verdictOf(detail)
      const paths = splitPaths(challenge.path)

      const files = []
      for (const remotePath of paths.slice(0, MAX_FILES)) {
        try {
          const content = await this.client.readFile(gid, id, remotePath)
          files.push({
            path: remotePath,
            content: content.length > MAX_FILE_BYTES
              ? `${content.slice(0, MAX_FILE_BYTES)}\n…（文件过长，只显示前 ${MAX_FILE_BYTES} 字符）`
              : content,
            truncated: content.length > MAX_FILE_BYTES,
          })
        } catch (error) {
          if (error instanceof SessionExpiredError) throw error
          files.push({ path: remotePath, content: '', error: error?.message ?? String(error) })
        }
      }

      // A file that still holds the platform's template is worth flagging: the
      // platform stores no answer for it, which reads as "the panel is broken".
      const skeleton = files.length > 0
        && files.every(file => file.error !== undefined || looksUnfilled(file.content))

      const choiceSets = Array.isArray(detail?.choose_test_cases?.test_sets)
        ? detail.choose_test_cases.test_sets
        : []

      // A choice challenge's statement is blank on purpose: the questions live
      // in `chooses`, and the answer that was submitted sits beside them.
      const submitted = new Map(choiceSets.map(test => [
        Number(test?.position),
        String(test?.actual_output ?? ''),
      ]))
      const chooses = Array.isArray(detail?.chooses) ? detail.chooses : []
      const questions = chooses
        .slice()
        .sort((left, right) => Number(left?.position ?? 0) - Number(right?.position ?? 0))
        .map(item => ({
          position: Number(item?.position ?? 0),
          title: stripHtml(String(item?.subject ?? '')),
          type: String(item?.question_name ?? ''),
          options: (Array.isArray(item?.challenge_question) ? [...item.challenge_question] : [])
            .sort((left, right) => Number(left?.position ?? 0) - Number(right?.position ?? 0))
            .map(option => stripHtml(String(option?.option_name ?? ''))),
          answer: submitted.get(Number(item?.position)) ?? null,
        }))

      return {
        gid,
        homeworkId: id,
        title: String(challenge.subject ?? game.name ?? gid).trim(),
        position: challenge.position ?? null,
        statement: dropImages(stripHtml(statementOf(detail))),
        passed: Boolean(verdict.passed),
        score: game.final_score ?? null,
        attempts: game.evaluate_count ?? null,
        costTime: game.cost_time ?? null,
        compileOutput: String(detail?.last_compile_output ?? '').slice(0, 4000),
        kind: choiceSets.length > 0 ? 'choice' : (paths.length > 0 ? 'code' : 'other'),
        choiceCount: choiceSets.length,
        questions,
        fileTotal: paths.length,
        skeleton,
        files,
        prev: detail?.prev_game ? String(detail.prev_game) : null,
        next: detail?.next_game ? String(detail.next_game) : null,
        fetchedAt: Date.now(),
      }
    })
  }

  // ---- 编程作业（hack homeworks） ----------------------------------------
  //
  // The platform exposes no list for these: `homework_commons` only answers
  // type=1/3/4 (前测 / 分组 / 课堂实验), so the only discovery path is probing
  // `hack_homework_detail.json?id=` over the homework id window — the same scan
  // the `educoder-lab` CLI calls `hacks`. One scan is cached for 12 hours.

  /** The course the panel presents (the account's first course). */
  async activeCourse() {
    const overview = await this.overview(false)
    const course = overview.courses[0]
    if (course === undefined) throw new EducoderError('这个账号还没有加入任何课程', 'NOT_FOUND')
    return course
  }

  /** Shape one row of `hack_homework_detail.json` for the panel. */
  shapeHackProblem(homeworkId, row) {
    return {
      homeworkId,
      identifier: String(row?.identifier ?? ''),
      name: stripHtml(String(row?.name ?? '')).trim(),
      description: dropImages(stripHtml(String(row?.description ?? ''))),
      difficulty: row?.difficult ?? null,
      score: row?.hack_score ?? null,
      // `is_compelet` is documented as unreliable (true for unworked problems),
      // so it is surfaced as the platform's claim, never as a verified verdict.
      platformMarked: row?.is_compelet === true,
      submitInfo: row?.submit_info ?? null,
      passRate: row?.pass_rate ?? null,
      status: Array.isArray(row?.status) ? row.status.join(' · ') : String(row?.status ?? ''),
      timeStatus: Number(row?.time_status ?? 0) || null,
      position: Number(row?.position ?? 0) || null,
    }
  }

  /** Read the cached scan, if it is for this course and still fresh. */
  async readProgrammingCache(courseIdentifier) {
    try {
      const parsed = JSON.parse(await readFile(this.programmingFile, 'utf8'))
      if (parsed?.course !== courseIdentifier) return null
      if (Date.now() - Number(parsed.at ?? 0) > PROGRAMMING_TTL_MS) return null
      if (!Array.isArray(parsed.items)) return null
      return parsed
    } catch {
      return null
    }
  }

  /** Persist a scan. A failed write only costs another scan. */
  async writeProgrammingCache(courseIdentifier, payload) {
    try {
      await mkdir(path.dirname(this.programmingFile), { recursive: true })
      await writeFile(
        this.programmingFile,
        JSON.stringify({ course: courseIdentifier, at: Date.now(), ...payload }),
        'utf8',
      )
    } catch {
      // best effort
    }
  }

  /**
   * Programming-assignment rows, scanning on first use.
   *
   * A poll while the scan runs returns progress instead of blocking, so the
   * page renders a progress bar rather than one request held for a minute.
   *
   * @param {boolean} [refresh] - rescan even when a cache exists.
   */
  async programming(refresh = false) {
    const course = await this.activeCourse()
    if (!refresh) {
      const cached = await this.readProgrammingCache(course.identifier)
      if (cached !== null) {
        return {
          state: 'ready',
          course: course.identifier,
          items: cached.items,
          window: cached.window ?? null,
          scannedAt: cached.at,
          failures: cached.failures ?? 0,
        }
      }
    }

    if (this.scan === null || this.scan.course !== course.identifier) {
      const state = {
        course: course.identifier,
        done: 0,
        total: 0,
        startedAt: Date.now(),
        items: [],
        window: null,
      }
      state.promise = this.runHackScan(course, state).catch((error) => {
        this.scan = null
        throw error
      })
      this.scan = state
    }

    const state = this.scan
    if (state.total === 0 || state.done < state.total) {
      return {
        state: 'scanning',
        course: state.course,
        done: state.done,
        total: state.total,
        startedAt: state.startedAt,
      }
    }
    const result = await state.promise
    this.scan = null
    return { state: 'ready', course: state.course, ...result }
  }

  /**
   * Everything the "finish it" button and the daily check need: which lab
   * homeworks still have unpassed challenges, and the programming assignments
   * whose state the platform refuses to state.
   */
  async unfinished() {
    const overview = await this.overview(false)
    const labs = []
    for (const course of overview.courses) {
      for (const homework of course.homeworks) {
        if (homework.finished) continue
        labs.push({
          course: course.name,
          name: homework.name,
          id: homework.id,
          passed: homework.passed,
          total: homework.total,
        })
      }
    }
    let hacks = []
    let hacksKnown = true
    try {
      const scan = await this.programming(false)
      if (scan.state === 'ready') {
        // Only open assignments are worth acting on: an expired one cannot be
        // submitted to, so it stays visible in the panel but out of the button.
        hacks = scan.items.filter(item => item.timeStatus === 1 || /提交中/.test(String(item.status ?? '')))
      } else {
        hacksKnown = false
      }
    } catch {
      hacksKnown = false
    }
    return {
      account: overview.account,
      labs,
      hacks,
      hacksKnown,
      totals: overview.totals,
    }
  }

  /** The prompt the "finish it" button hands to a fresh session. */
  solvePrompt(target) {
    const lines = [
      '头歌（EduCoder）作业收尾。这是「头歌进度」面板上的「一键完成」按钮触发的任务。',
      '',
      `账号：${target.account}`,
    ]
    if (target.labs.length > 0) {
      lines.push('', '未完成的课堂实训（带上的关卡可能都要写代码）：')
      for (const item of target.labs) {
        lines.push(`- ${item.course} / ${item.name}（homework_id=${item.id}，已过 ${item.passed}/${item.total}）`)
      }
    } else {
      lines.push('', '课堂实训：全部关卡已通过。')
    }
    if (target.hacks.length > 0) {
      lines.push('', `待核对的编程作业（${target.hacks.length} 道；平台不返回可靠的通过状态，需要逐题确认）：`)
      for (const item of target.hacks.slice(0, 60)) {
        lines.push(`- ${item.name}（homework_id=${item.homeworkId}，identifier=${item.identifier}）`)
      }
    }
    lines.push(
      '',
      '做法：',
      '1. 先用 educoder_sweep（mode=scan）复核课堂实训的未完成关卡，以它为准。',
      '2. 对每份仍有未通过关卡的作业，用 educoder_sweep（mode=solve）或 educoder_homework 做完：它自己走关卡、写代码、提交评测并按报错重试。',
      '3. 编程作业用工作区里的命令行工具：`node educoder-kit/educoder.mjs oj <identifier>` 读题，`ojsubmit <identifier> <本地文件>` 提交。先逐题确认是否真的没通过（平台的 is_compelet 字段不可信），只提交确实未通过的题。',
      '4. 每道题最多重试 3 次；同一处报错两次就跳过并记录原因。',
      '5. 最后给我一份简短报告：通过了几题、失败几题、失败原因；不要贴完整代码。',
      '',
      '约束：只动未通过的题，不要重写已经通过的答案；提交会消耗平台评测次数，其余时间不要提交。',
    )
    return lines.join('\n')
  }

  /** The prompt the daily check delivers: detect and report, submit nothing. */
  timerPrompt() {
    return [
      '头歌（EduCoder）定时检测（由「头歌进度」面板设置的时间触发）。',
      '',
      '1. 用 educoder_sweep（mode=scan）检查是否还有未通过的课堂实训关卡。',
      '2. 用 `node educoder-kit/educoder.mjs labs` 交叉核对一遍，避免只信一个来源。',
      '3. 如果全部完成：只回一行「头歌：全部完成（<现在时间>）」，不要提交任何东西。',
      '4. 如果还有未完成项：列出课程、作业名、未通过关卡数，并问我是否现在做完。不要自动提交。',
      '',
      '约束：这是检测任务，除 educoder_sweep 的 scan 模式外不要触发任何提交，不要改代码。',
    ].join('\n')
  }

  async runHackScan(course, state) {
    const homeworks = this.rawHomeworks.get(String(course.identifier))
      ?? await this.client.homeworks(course.identifier)
    const ids = homeworks
      .map(row => Number(row?.homework_id))
      .filter(id => Number.isFinite(id) && id > 0)

    if (ids.length === 0) {
      state.total = 1
      state.done = 1
      return { items: [], window: null, failures: 0, scannedAt: Date.now() }
    }

    const from = this.hackScanFrom > 0 ? this.hackScanFrom : Math.min(...ids) - HACK_SPAN_BACK
    const to = this.hackScanTo > 0 ? this.hackScanTo : Math.max(...ids) + HACK_SPAN_FORWARD
    const targets = []
    for (let id = to; id >= from; id -= 1) targets.push(id)
    state.total = targets.length

    const items = []
    let cursor = 0
    let failures = 0

    const worker = async () => {
      for (;;) {
        const index = cursor
        cursor += 1
        if (index >= targets.length) return
        const id = targets[index]
        try {
          const data = await this.client.request(
            'GET',
            `/courses/${encodeURIComponent(course.identifier)}/homework_commons/hack_homework_detail.json`
            + `?id=${id}&zzud=${encodeURIComponent(this.client.zzud)}`,
          )
          const rows = Array.isArray(data?.data) ? data.data : []
          // Homework-level facts ride along with every problem row: the panel
          // groups by homework id and shows 状态 / 进度 x/y / 剩余时间 there.
          const meta = {
            homeworkCount: Number(data?.count ?? rows.length) || rows.length,
            homeworkPassed: Number(data?.pass_count ?? 0),
            homeworkStatusTime: String(rows[0]?.status_time ?? ''),
            homeworkScore: Number(data?.total_score ?? 0) || null,
          }
          for (const row of rows) items.push({ ...this.shapeHackProblem(id, row), ...meta })
        } catch (error) {
          if (error instanceof SessionExpiredError) throw error
          failures += 1
        } finally {
          state.done += 1
        }
      }
    }

    await Promise.all(Array.from({ length: HACK_CONCURRENCY }, worker))

    items.sort((left, right) => (left.homeworkId === right.homeworkId
      ? (left.position ?? 0) - (right.position ?? 0)
      : left.homeworkId - right.homeworkId))

    const payload = { items, window: { from, to }, failures, scannedAt: Date.now() }
    await this.writeProgrammingCache(course.identifier, payload)
    return payload
  }

  /**
   * One programming assignment: its statement, and — only when the user asks —
   * the code the platform holds for it.
   *
   * Reading code calls `start.json`, which is what opening the problem in the
   * platform does: it creates/returns the user's workspace for one language.
   * That is a write, so it never happens on a page load; the page shows a button.
   *
   * @param {number} homeworkId
   * @param {string} identifier - the problem's hack identifier.
   * @param {{readCode?: boolean}} [options]
   */
  async problem(homeworkId, identifier, options = {}) {
    const id = Number(homeworkId)
    if (!Number.isFinite(id) || id <= 0) throw new EducoderError('缺少编程作业 id', 'BAD_INPUT')
    const hackId = String(identifier ?? '').trim()
    if (hackId === '') throw new EducoderError('缺少题目标识', 'BAD_INPUT')
    const course = await this.activeCourse()

    return this.withAuth(async () => {
      const data = await this.client.request(
        'GET',
        `/courses/${encodeURIComponent(course.identifier)}/homework_commons/hack_homework_detail.json`
        + `?id=${id}&zzud=${encodeURIComponent(this.client.zzud)}`,
      )
      const rows = Array.isArray(data?.data) ? data.data : []
      const row = rows.find(item => String(item?.identifier) === hackId)
      if (row === undefined) throw new EducoderError('这份编程作业里找不到这道题', 'NOT_FOUND')

      const shaped = this.shapeHackProblem(id, row)
      let code = null
      let language = null

      if (options.readCode === true) {
        for (const lang of HACK_LANGUAGES) {
          try {
            const start = await this.client.request(
              'GET',
              `/problems/${encodeURIComponent(hackId)}/start.json?language=${lang}`
              + `&zzud=${encodeURIComponent(this.client.zzud)}`,
            )
            const mid = start?.identifier
            if (start?.status !== 0 || !mid) continue
            const result = await this.client.request(
              'GET',
              `/myproblems/${encodeURIComponent(String(mid))}/result.json?mode=1`
              + `&zzud=${encodeURIComponent(this.client.zzud)}`,
            )
            const candidate = result?.data?.code ?? result?.code ?? null
            if (typeof candidate === 'string' && candidate.trim() !== '') {
              code = candidate
              language = lang
              break
            }
            if (language === null) language = lang
          } catch (error) {
            if (error instanceof SessionExpiredError) throw error
          }
        }
      }

      return {
        ...shaped,
        code,
        language,
        readCode: options.readCode === true,
        fetchedAt: Date.now(),
      }
    })
  }
}