/**
 * dsh-touge — Client half.
 *
 * One Settings page: the account's courses, each homework's completion, and for
 * every challenge the statement, its multiple-choice questions, and the code
 * files the platform is holding. All data comes from the Host half's
 * same-origin routes; the page never talks to educoder.net, so no credentials
 * reach the browser.
 *
 * Registered into `settings.section`; styles ride in a component-local <style>
 * element so unmounting removes them, and colors are theme tokens only.
 */
window.__ModuleLoader__.load({
  id: 'dsh-touge',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const {
      useCallback,
      useEffect,
      useRef,
      useState,
      useSyncExternalStore,
    } = React

    const BASE = '/dsh-touge'

    /** Page copy. Kept in the bundle so the page renders before any locale file loads. */
    const MESSAGES = {
      zh: {
        nav: '头歌进度',
        title: '头歌学习进度',
        subtitle: '课程 · 作业 · 每道关卡提交的代码',
        tabLabs: '课堂实训',
        tabHacks: '编程作业',
        hackScanning: '正在扫描编程作业',
        hackScanHint: '平台没有作业清单接口，只能按作业编号逐个探测；首次约十几秒，之后走缓存。',
        hackEmpty: '这个窗口里没有找到编程作业。',
        hackCount: '道题',
        hackClass: '班级',
        hackScore: '分值',
        hackDifficulty: '难度',
        hackReadCode: '读取我的代码',
        hackReading: '正在读取…',
        hackNoCode: '平台还没有这道题的代码（没提交过，或本次作业已归档）。',
        hackCodeUnavailable: '读取失败：平台没有返回代码。',
        hackMarked: '平台标记完成',
        skeletonNote: '平台里这份文件还是初始模板——你写的代码没有写回这个文件（可能是评测环境里直接跑通的）。',
        expandCode: '展开全部',
        collapseCode: '收起',
        solveNow: '一键完成',
        solving: '正在安排…',
        nothingLeft: '已经没有未完成的作业了。',
        runQueued: '已开一个新会话开始做：{labs} 份实训、{hacks} 道编程作业待核对。',
        labsLeft: '{n} 份作业未完成',
        hacksLeft: '{n} 份编程作业待核对',
        hacksExpired: '{n} 份已截止',
        hackTotal: '满分',
        hackRemaining: '剩',
        timerLabel: '每天检测',
        timerSave: '保存',
        timerOff: '停用',
        timerSaved: '已保存',
        timerNone: '这个 profile 没有启用定时任务服务',
        timerHint: '定时只检测并提醒，不会自动提交',
        timerNext: '下次 {time}',
        timerForeign: '这条检测由你已有的定时任务「{title}」负责，这里只改时间',
        signedInAs: '已登录',
        loginEmpty: '手机号和密码都要填',
        loginRequired: '登录后才能看进度、作业和代码。',
        passwordPlaceholder: '密码',
        autoNote: '按钮会在新会话里执行',
        refresh: '刷新',
        account: '账号',
        notSignedIn: '还没有登录头歌',
        expired: '头歌会话已过期，请重新登录',
        signInHint: '填手机号和密码，登录后就能看到进度和代码。凭据只发给本机后端。',
        phone: '手机号',
        password: '密码',
        signIn: '登录',
        signingIn: '登录中…',
        total: '总体进度',
        challengesUnit: '关',
        coursesUnit: '门课程',
        homeworksUnit: '份作业',
        allPassed: '全部通过',
        deadline: '截止',
        closed: '已截止',
        dueIn: '剩',
        daysUnit: '天',
        updatedAt: '更新于',
        chooseHomework: '选一份作业',
        chooseHint: '点左侧任意作业，展开它每一关的通过情况和代码。',
        chooseChallenge: '选一道关卡',
        chooseChallengeHint: '点左侧关卡，这里显示题目描述和提交的代码。',
        statement: '题目描述',
        noStatement: '这道关卡没有文字描述。',
        questions: '选择题',
        yourAnswer: '你的答案',
        code: '代码',
        copy: '复制',
        copied: '已复制',
        noCode: '这道关卡没有代码文件。',
        choice: '选择题',
        filesUnit: '个文件',
        passed: '已通过',
        notPassed: '未通过',
        score: '得分',
        attempts: '提交次数',
        lines: '行',
        emptyCourse: '这门课还没有作业。',
        empty: '还没有数据。',
        retry: '重试',
        loading: '读取中…',
        compileOutput: '评测输出',
        truncated: '内容过长，已截断',
        prev: '上一关',
        next: '下一关',
        errorTitle: '读取失败',
        readCode: '读取中…',
        moreFiles: '只显示前',
      },
      en: {
        nav: 'EduCoder progress',
        title: 'EduCoder progress',
        subtitle: 'Courses, homeworks, and the code each challenge holds',
        tabLabs: 'Lab homeworks',
        tabHacks: 'Programming',
        hackScanning: 'Scanning programming assignments',
        hackScanHint: 'The platform has no list endpoint for these, so they are probed by homework id; about ten seconds once, then cached.',
        hackEmpty: 'No programming assignments found in this window.',
        hackCount: 'problems',
        hackClass: 'Class',
        hackScore: 'Points',
        hackDifficulty: 'Level',
        hackReadCode: 'Read my code',
        hackReading: 'Reading…',
        hackNoCode: 'The platform holds no code for this problem yet (never submitted, or archived).',
        hackCodeUnavailable: 'Could not read: the platform returned no code.',
        hackMarked: 'Platform-marked done',
        skeletonNote: 'This file is still the platform template — your code was not written back to it (it may have passed inside the grading environment only).',
        expandCode: 'Expand all',
        collapseCode: 'Collapse',
        solveNow: 'Finish them',
        solving: 'Scheduling…',
        nothingLeft: 'Nothing is left unfinished.',
        runQueued: 'Started a new session for it: {labs} homeworks, {hacks} programming problems to check.',
        labsLeft: '{n} homeworks unfinished',
        hacksLeft: '{n} programming homeworks to check',
        hacksExpired: '{n} expired',
        hackTotal: 'out of',
        hackRemaining: 'left',
        timerLabel: 'Daily check',
        timerSave: 'Save',
        timerOff: 'Turn off',
        timerSaved: 'Saved',
        timerNone: 'This profile has no schedule service',
        timerHint: 'The daily check only reports; it never submits',
        timerNext: 'Next {time}',
        timerForeign: 'Your existing task "{title}" runs this check; only the time changes here',
        signedInAs: 'Signed in as',
        loginEmpty: 'Enter both the phone and the password',
        loginRequired: 'Sign in to see progress, homeworks, and code.',
        passwordPlaceholder: 'password',
        autoNote: 'The button runs in a new session',
        refresh: 'Refresh',
        account: 'Account',
        notSignedIn: 'Not signed in to EduCoder',
        expired: 'The EduCoder session expired. Sign in again.',
        signInHint: 'Enter the phone number and password to see progress and code. They go to this machine only.',
        phone: 'Phone',
        password: 'Password',
        signIn: 'Sign in',
        signingIn: 'Signing in…',
        total: 'Overall progress',
        challengesUnit: 'challenges',
        coursesUnit: 'courses',
        homeworksUnit: 'homeworks',
        allPassed: 'All passed',
        deadline: 'Due',
        closed: 'Closed',
        dueIn: 'in',
        daysUnit: 'days',
        updatedAt: 'Updated',
        chooseHomework: 'Pick a homework',
        chooseHint: 'Pick a homework on the left to see how each challenge went and the code it holds.',
        chooseChallenge: 'Pick a challenge',
        chooseChallengeHint: 'Pick a challenge on the left to see its statement and submitted code.',
        statement: 'Statement',
        noStatement: 'This challenge has no written statement.',
        questions: 'Questions',
        yourAnswer: 'Your answer',
        code: 'Code',
        copy: 'Copy',
        copied: 'Copied',
        noCode: 'This challenge holds no code files.',
        choice: 'Multiple choice',
        filesUnit: 'files',
        passed: 'Passed',
        notPassed: 'Not passed',
        score: 'Score',
        attempts: 'Attempts',
        lines: 'lines',
        emptyCourse: 'This course has no homeworks yet.',
        empty: 'Nothing to show yet.',
        retry: 'Retry',
        loading: 'Loading…',
        compileOutput: 'Grading output',
        truncated: 'Truncated',
        prev: 'Previous',
        next: 'Next',
        errorTitle: 'Could not read',
        readCode: 'Loading…',
        moreFiles: 'Showing first',
      },
    }

    const STYLE = `
.edv-shell { height: 100%; overflow-y: auto; box-sizing: border-box; padding: 20px 24px 48px; }
.edv-page { display: flex; flex-direction: column; gap: 16px; max-width: 1180px; margin: 0 auto; color: var(--dsw-alias-label-primary); }
.edv-main { display: flex; flex-direction: column; gap: 14px; }
.edv-segs { display: flex; gap: 6px; border-bottom: 1px solid var(--dsw-alias-border-l1); padding-bottom: 10px; }
.edv-seg { appearance: none; font: inherit; font-size: 12px; padding: 5px 12px; border-radius: 8px; cursor: pointer;
  border: 1px solid transparent; background: transparent; color: var(--dsw-alias-label-secondary); display: inline-flex; gap: 6px; align-items: center; }
.edv-seg:hover { color: var(--dsw-alias-label-primary); }
.edv-seg.is-active { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l2); font-weight: 600; }
.edv-seg-count { font-size: 11px; color: var(--dsw-alias-label-tertiary); font-weight: 400; }
.edv-labs { display: flex; flex-direction: column; gap: 16px; }
.edv-scan { display: flex; flex-direction: column; gap: 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 12px; }
.edv-hacks { display: flex; flex-direction: column; gap: 6px; }
.edv-hack-row { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.edv-hack-row.is-open, .edv-hack-row.is-active { border-color: var(--dsw-alias-border-l2); }
.edv-hack-row.is-active { box-shadow: inset 2px 0 0 var(--dsw-alias-brand-primary); }
.edv-hack-row-main { display: flex; align-items: center; gap: 8px; min-width: 0; }
.edv-hack-name { flex: 1 1 auto; min-width: 0; appearance: none; background: none; border: 0; padding: 0; font: inherit; font-size: 12px; line-height: 1.5; color: inherit; text-align: left; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.edv-hack-name:hover { color: var(--dsw-alias-brand-primary); }
.edv-hack-name:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.edv-hack-progress { flex: none; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.edv-hack-time { flex: none; font-size: 11px; color: var(--dsw-alias-label-tertiary); white-space: nowrap; }
.edv-hack-group { display: flex; flex-direction: column; gap: 6px; border-top: 1px solid var(--dsw-alias-border-l1); padding-top: 8px; margin-top: 2px; }
.edv-hack-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.edv-hack { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 8px 10px; display: flex; flex-direction: column; gap: 4px; }
.edv-hack.is-active { box-shadow: inset 2px 0 0 var(--dsw-alias-brand-primary); border-color: var(--dsw-alias-border-l2); }
.edv-hack-btn { appearance: none; background: none; border: 0; padding: 0; font: inherit; color: inherit; text-align: left; cursor: pointer; font-size: 12px; line-height: 1.5; }
.edv-hack-btn:hover { color: var(--dsw-alias-brand-primary); }
.edv-hack-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.edv-hack-meta { font-size: 11px; color: var(--dsw-alias-label-tertiary); display: flex; gap: 8px; flex-wrap: wrap; }
.edv-note { margin: 0; border: 1px solid var(--dsw-alias-state-warn-primary); border-radius: 8px; padding: 8px 10px; font-size: 11px; line-height: 1.6; color: var(--dsw-alias-state-warn-primary); }
.edv-code.is-expanded { max-height: none; }
.edv-bar-actions { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 10px 12px; }
.edv-bar-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.edv-bar-count { font-size: 12px; font-weight: 600; }
.edv-bar-sub { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.edv-bar-msg { font-size: 11px; color: var(--dsw-alias-label-secondary); line-height: 1.5; }
.edv-bar-buttons { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.edv-timer { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.edv-input.is-time { font-size: 12px; padding: 3px 6px; border-radius: 6px; color: var(--dsw-alias-label-primary);
  border: 1px solid var(--dsw-alias-border-l2); background: transparent; color-scheme: light dark; }
.edv-hint { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.edv-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.edv-title { margin: 0; font-size: 18px; font-weight: 600; line-height: 1.3; }
.edv-subtitle { margin: 4px 0 0; font-size: 12px; color: var(--dsw-alias-label-tertiary); }
.edv-header-actions { display: flex; align-items: center; gap: 10px; }
.edv-account { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.edv-stamp { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.edv-btn { appearance: none; font: inherit; font-size: 12px; padding: 6px 12px; border-radius: 8px; cursor: pointer;
  border: 1px solid var(--dsw-alias-border-l2); background: transparent; color: var(--dsw-alias-label-primary); }
.edv-btn:hover:not(:disabled) { box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l1); }
.edv-btn:disabled { opacity: .55; cursor: default; }
.edv-btn.is-primary { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-primary); font-weight: 600; }
.edv-btn.is-small { padding: 3px 9px; font-size: 11px; }
.edv-login { border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 18px; display: flex; flex-direction: column; gap: 12px; max-width: 420px; }
.edv-auth { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 10px 12px; }
.edv-auth-fields { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; }
.edv-field.is-inline { flex-direction: row; align-items: center; gap: 6px; }
.edv-field.is-inline span { font-size: 11px; color: var(--dsw-alias-label-tertiary); white-space: nowrap; }
.edv-input.is-auth { width: 150px; font-size: 12px; padding: 5px 8px; }
.edv-auth-state { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 11px; }
.edv-auth-ok { color: var(--dsw-alias-state-success-primary); }
.edv-auth-bad { color: var(--dsw-alias-label-tertiary); }
.edv-login-title { margin: 0; font-size: 14px; font-weight: 600; }
.edv-login-hint { margin: 0; font-size: 12px; color: var(--dsw-alias-label-tertiary); line-height: 1.5; }
.edv-field { display: flex; flex-direction: column; gap: 4px; }
.edv-field span { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.edv-input { font: inherit; font-size: 13px; padding: 7px 10px; border-radius: 8px; color: var(--dsw-alias-label-primary);
  border: 1px solid var(--dsw-alias-border-l2); background: transparent; }
.edv-input:focus { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -1px; }
.edv-summary { border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 14px 16px; display: flex; flex-direction: column; gap: 10px; }
.edv-summary-top { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.edv-summary-label { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.edv-summary-value { font-size: 20px; font-weight: 600; }
.edv-summary-value small { font-size: 13px; font-weight: 400; color: var(--dsw-alias-label-tertiary); margin-left: 4px; }
.edv-summary-meta { font-size: 12px; color: var(--dsw-alias-label-tertiary); }
.edv-bar { height: 6px; border-radius: 99px; background: var(--dsw-alias-border-l1); overflow: hidden; }
.edv-bar-fill { display: block; height: 100%; border-radius: 99px; background: var(--dsw-alias-state-idle-primary); transition: width .3s ease; }
.edv-bar-fill.is-full { background: var(--dsw-alias-state-success-primary); }
.edv-grid { display: grid; grid-template-columns: minmax(230px, 300px) minmax(0, 1fr); gap: 16px; align-items: start; }
.edv-list { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.edv-course { display: flex; flex-direction: column; gap: 6px; }
.edv-course-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 0 2px; flex-wrap: wrap; }
.edv-course-name { font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-secondary); }
.edv-course-count { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.edv-hw { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
.edv-hw.is-open { border-color: var(--dsw-alias-border-l2); }
.edv-hw-btn { appearance: none; background: none; border: 0; border-radius: 8px; padding: 2px; margin: -2px; font: inherit; color: inherit; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 6px; }
.edv-hw-btn:hover .edv-hw-name { color: var(--dsw-alias-brand-primary); }
.edv-hw-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.edv-hw-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.edv-hw-name { font-size: 13px; line-height: 1.4; font-weight: 500; display: flex; align-items: baseline; gap: 6px; }
.edv-chevron { flex: none; font-size: 10px; color: var(--dsw-alias-label-tertiary); transition: transform .15s ease; display: inline-block; }
.edv-chevron.is-open { transform: rotate(90deg); }
.edv-count { font-size: 11px; color: var(--dsw-alias-label-tertiary); white-space: nowrap; }
.edv-count.is-full { color: var(--dsw-alias-state-success-primary); }
.edv-deadline { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.edv-deadline.is-soon { color: var(--dsw-alias-state-warn-primary); }
.edv-deadline.is-closed { color: var(--dsw-alias-state-error-primary); }
.edv-challenges { list-style: none; margin: 4px 0 0; padding: 8px 0 0; display: flex; flex-direction: column; gap: 2px; border-top: 1px solid var(--dsw-alias-border-l1); }
.edv-challenge { width: 100%; appearance: none; background: none; border: 0; border-radius: 8px; padding: 6px 8px; font: inherit; color: inherit; text-align: left; cursor: pointer; display: flex; align-items: flex-start; gap: 8px; font-size: 12px; line-height: 1.45; }
.edv-challenge:hover { box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l1); }
.edv-challenge.is-active { box-shadow: inset 2px 0 0 var(--dsw-alias-brand-primary); }
.edv-challenge:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }
.edv-dot { flex: none; width: 6px; height: 6px; border-radius: 99px; margin-top: 5px; background: var(--dsw-alias-state-idle-primary); }
.edv-dot.is-pass { background: var(--dsw-alias-state-success-primary); }
.edv-ch-title { flex: 1; min-width: 0; }
.edv-ch-meta { flex: none; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.edv-detail { min-width: 0; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 16px; position: sticky; top: 0; }
.edv-empty { margin: 0; font-size: 12px; color: var(--dsw-alias-label-tertiary); line-height: 1.6; }
.edv-empty.is-panel { padding: 24px 0; text-align: center; }
.edv-task { display: flex; flex-direction: column; gap: 16px; }
.edv-task-head { display: flex; flex-direction: column; gap: 8px; }
.edv-task-title { margin: 0; font-size: 15px; font-weight: 600; line-height: 1.4; }
.edv-badges { display: flex; flex-wrap: wrap; gap: 6px; }
.edv-badge { font-size: 11px; padding: 2px 8px; border-radius: 99px; border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary); }
.edv-badge.is-pass { color: var(--dsw-alias-state-success-primary); border-color: currentColor; }
.edv-badge.is-fail { color: var(--dsw-alias-state-warn-primary); border-color: currentColor; }
.edv-section { display: flex; flex-direction: column; gap: 8px; }
.edv-section-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.edv-section-title { margin: 0; font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-secondary); }
.edv-tabs { display: flex; gap: 4px; flex-wrap: wrap; }
.edv-tab { appearance: none; font: inherit; font-size: 11px; padding: 2px 8px; border-radius: 6px; cursor: pointer; color: var(--dsw-alias-label-secondary);
  border: 1px solid var(--dsw-alias-border-l1); background: transparent; }
.edv-tab.is-active { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-brand-primary); box-shadow: inset 0 -2px 0 var(--dsw-alias-brand-primary); }
.edv-tab:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.edv-statement, .edv-code, .edv-pre { margin: 0; padding: 12px; border-radius: 10px; border: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-primary); font-size: 12px; line-height: 1.65; white-space: pre-wrap; word-break: break-word; overflow: auto; max-height: 420px; }
.edv-code { font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace); font-size: var(--dsh-code-font-size, 12px); line-height: 1.6; tab-size: 4; white-space: pre; max-height: 520px; }
.edv-file-meta { font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.edv-questions { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; max-height: 520px; overflow: auto; }
.edv-question { border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.edv-q-title { font-size: 12px; line-height: 1.6; }
.edv-options { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.edv-option { display: flex; gap: 8px; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary); padding: 2px 6px; border-radius: 6px; }
.edv-option.is-picked { color: var(--dsw-alias-label-primary); box-shadow: inset 2px 0 0 var(--dsw-alias-state-success-primary); }
.edv-option-key { flex: none; width: 16px; font-weight: 600; color: var(--dsw-alias-label-tertiary); }
.edv-option.is-picked .edv-option-key { color: var(--dsw-alias-state-success-primary); }
.edv-q-answer { font-size: 11px; color: var(--dsw-alias-state-success-primary); }
.edv-error { margin: 0; font-size: 12px; color: var(--dsw-alias-state-error-primary); }
.edv-error-box { border: 1px solid var(--dsw-alias-state-error-primary); border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.edv-error-title { font-size: 12px; font-weight: 600; color: var(--dsw-alias-state-error-primary); }
.edv-actions { display: flex; gap: 8px; justify-content: flex-end; }
.edv-compile summary { font-size: 12px; color: var(--dsw-alias-label-secondary); cursor: pointer; }
.edv-compile .edv-pre { margin-top: 8px; font-family: var(--ds-font-family-code, ui-monospace, monospace); }
.edv-loading { font-size: 12px; color: var(--dsw-alias-label-tertiary); padding: 8px 0; }
@media (max-width: 1100px) {
  .edv-grid { grid-template-columns: minmax(0, 1fr); }
  .edv-detail { position: static; }
  .edv-code, .edv-statement { max-height: 340px; }
}
`

    /** Same-origin URL for a route, correct under any served base path. */
    function apiUrl(path) {
      const relative = `${BASE}${path}`.replace(/^\/+/, '')
      if (typeof document === 'undefined') return `/${relative}`
      const url = new URL(relative, document.baseURI)
      return `${url.pathname}${url.search}`
    }

    /** One JSON call, with the host's error code preserved. */
    async function call(path, options) {
      const response = await fetch(apiUrl(path), { cache: 'no-store', ...options })
      let body = null
      try {
        body = await response.json()
      } catch {
        body = null
      }
      if (!response.ok) {
        const error = new Error(body?.error ?? `HTTP ${response.status}`)
        error.code = body?.code ?? 'HTTP'
        error.status = response.status
        throw error
      }
      return body ?? {}
    }

    /** Whether a failure means "the credential, not the network, is the problem". */
    function isAuthFailure(failure) {
      return failure?.code === 'NO_AUTH'
        || failure?.code === 'SESSION_EXPIRED'
        || failure?.code === 'BAD_CREDENTIALS'
        || failure?.code === 'UNBOUND_ACCOUNT'
        || failure?.status === 401
        || failure?.status === 403
    }

    /** `2026-12-13 23:59:00` -> `12-13 23:59`; keeps the year when it is not this one. */
    function formatWhen(value) {
      const match = /^(\d{4})-(\d{2})-(\d{2})[ T]?(\d{2}:\d{2})?/.exec(String(value ?? ''))
      if (match === null) return String(value ?? '')
      const clock = match[4] ? ` ${match[4]}` : ''
      const year = Number(match[1]) === new Date().getFullYear() ? '' : `${match[1]}-`
      return `${year}${match[2]}-${match[3]}${clock}`
    }

    /** Deadline text plus how it should read: closed, soon, or ordinary. */
    function deadlineOf(value, t) {
      const raw = String(value ?? '')
      const at = Date.parse(raw.replace(' ', 'T'))
      const stamp = `${t('deadline')} ${formatWhen(raw)}`
      if (Number.isNaN(at)) return { text: stamp, tone: '' }
      const diff = at - Date.now()
      if (diff <= 0) return { text: `${stamp} · ${t('closed')}`, tone: ' is-closed' }
      const days = Math.ceil(diff / 86_400_000)
      if (days > 30) return { text: stamp, tone: '' }
      return { text: `${stamp} · ${t('dueIn')} ${days} ${t('daysUnit')}`, tone: days <= 3 ? ' is-soon' : '' }
    }

    function lineCount(text) {
      return String(text ?? '').split('\n').length
    }

    function clockOf(timestamp) {
      const date = new Date(Number(timestamp ?? 0))
      if (Number.isNaN(date.getTime()) || Number(timestamp) === 0) return ''
      const pad = (value) => String(value).padStart(2, '0')
      return `${pad(date.getHours())}:${pad(date.getMinutes())}`
    }

    /** A progress bar in the host's own shape. */
    function ProgressBar(props) {
      const total = Number(props.total ?? 0)
      const passed = Number(props.passed ?? 0)
      const percent = total > 0 ? Math.round((passed / total) * 100) : 0
      return h('div', {
        className: 'edv-bar',
        role: 'progressbar',
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': percent,
        'aria-label': props.label ?? `${passed}/${total}`,
      }, h('span', {
        className: `edv-bar-fill${percent >= 100 && total > 0 ? ' is-full' : ''}`,
        style: { width: `${percent}%` },
      }))
    }

    /** Sidebar glyph: three rising bars, drawn in the icon slot's own color. */
    function PanelIcon(props) {
      const size = Number(props?.size) > 0 ? Number(props.size) : 18
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
        style: { display: 'block' },
      },
      h('rect', { x: 3, y: 12, width: 4.5, height: 9, rx: 2.2, fill: 'currentColor', opacity: 0.55 }),
      h('rect', { x: 9.75, y: 8, width: 4.5, height: 13, rx: 2.2, fill: 'currentColor', opacity: 0.8 }),
      h('rect', { x: 16.5, y: 3.5, width: 4.5, height: 17.5, rx: 2.2, fill: 'currentColor' }))
    }

    /**
     * Bind the page to one Client context.
     * @param {any} ctx - Client plugin context.
     */
    function createPage(ctx) {
      const localeStore = typeof ctx.locale?.getSnapshot === 'function' ? ctx.locale : null
      const subscribeLocale = localeStore !== null
        ? fn => localeStore.subscribe(fn)
        : () => () => {}
      const readLocale = () => {
        const snapshot = localeStore !== null
          ? localeStore.getSnapshot()
          : (typeof ctx.locale?.getLocale === 'function' ? ctx.locale.getLocale() : null)
        return String(snapshot?.active ?? 'en')
      }

      return function EducoderViewPage() {
        const activeLocale = useSyncExternalStore(subscribeLocale, readLocale, readLocale)
        const t = useCallback((key) => {
          const dict = activeLocale.toLowerCase().startsWith('zh') ? MESSAGES.zh : MESSAGES.en
          return dict[key] ?? MESSAGES.en[key] ?? key
        }, [activeLocale])

        const [status, setStatus] = useState(null)
        const [overview, setOverview] = useState(null)
        const [loading, setLoading] = useState(true)
        const [error, setError] = useState(null)
        const [needLogin, setNeedLogin] = useState(false)
        const [authIssue, setAuthIssue] = useState('')
        const [credentials, setCredentials] = useState({ login: '', password: '' })
        const [signingIn, setSigningIn] = useState(false)
        const [authMessage, setAuthMessage] = useState('')

        const [openHomework, setOpenHomework] = useState(null)
        const [homework, setHomework] = useState(null)
        const [homeworkLoading, setHomeworkLoading] = useState(false)
        const [homeworkError, setHomeworkError] = useState(null)

        const [selectedGid, setSelectedGid] = useState(null)
        const [task, setTask] = useState(null)
        const [taskLoading, setTaskLoading] = useState(false)
        const [taskError, setTaskError] = useState(null)
        const [activeFile, setActiveFile] = useState(0)
        const [copied, setCopied] = useState(false)
        const [codeExpanded, setCodeExpanded] = useState(false)

        // Programming assignments: a separate tab with its own scan and pane.
        const [mode, setMode] = useState('labs')
        const [hacks, setHacks] = useState(null)
        const [hacksError, setHacksError] = useState(null)
        const [hackScanning, setHackScanning] = useState(false)
        const [hackProgress, setHackProgress] = useState({ done: 0, total: 0 })
        const [selectedProblem, setSelectedProblem] = useState(null)
        const [openHack, setOpenHack] = useState(null)
        const [problem, setProblem] = useState(null)
        const [problemLoading, setProblemLoading] = useState(false)
        const [problemError, setProblemError] = useState(null)
        const [readingCode, setReadingCode] = useState(false)
        const [timer, setTimer] = useState(null)
        const [timerTime, setTimerTime] = useState('22:00')
        const [timerSaved, setTimerSaved] = useState('')
        const [solving, setSolving] = useState(false)
        const [solveMsg, setSolveMsg] = useState('')

        const mounted = useRef(true)
        const homeworkSeq = useRef(0)
        const taskSeq = useRef(0)

        useEffect(() => {
          mounted.current = true
          return () => { mounted.current = false }
        }, [])

        useEffect(() => {
          if (!copied) return undefined
          const timer = setTimeout(() => setCopied(false), 1600)
          return () => clearTimeout(timer)
        }, [copied])

        const enterLogin = useCallback((failure) => {
          setNeedLogin(true)
          setAuthIssue(failure?.code === 'SESSION_EXPIRED' ? 'SESSION_EXPIRED' : 'NO_AUTH')
          setOverview(null)
          setHomework(null)
          setTask(null)
          setHomeworkError(null)
          setTaskError(null)
        }, [])

        const loadOverview = useCallback(async (refresh) => {
          setLoading(true)
          setError(null)
          try {
            const data = await call(`/overview${refresh ? '?refresh=1' : ''}`)
            if (!mounted.current) return
            setOverview(data)
            setNeedLogin(false)
            setAuthIssue('')
          } catch (failure) {
            if (!mounted.current) return
            if (isAuthFailure(failure)) enterLogin(failure)
            else setError(failure)
          } finally {
            if (mounted.current) setLoading(false)
          }
        }, [enterLogin])

        useEffect(() => {
          let alive = true
          call('/status')
            .then((data) => {
              if (!alive) return
              setStatus(data)
              // Prefill the phone; the password is never returned by the host.
              if (typeof data?.suggestLogin === 'string' && data.suggestLogin !== '') {
                setCredentials(current => (current.login === ''
                  ? { ...current, login: data.suggestLogin }
                  : current))
              }
            })
            .catch(() => {})
            .finally(() => { if (alive) loadOverview(false) })
          return () => { alive = false }
        }, [loadOverview])

        /** Load one homework, tagging the request so a late reply cannot win. */
        const loadHomework = useCallback(async (id) => {
          const seq = ++homeworkSeq.current
          setHomework(null)
          setHomeworkError(null)
          setHomeworkLoading(true)
          try {
            const data = await call(`/homework?id=${encodeURIComponent(id)}`)
            if (!mounted.current || seq !== homeworkSeq.current) return
            setHomework(data)
          } catch (failure) {
            if (!mounted.current || seq !== homeworkSeq.current) return
            setHomeworkError(failure)
            if (isAuthFailure(failure)) enterLogin(failure)
          } finally {
            if (mounted.current && seq === homeworkSeq.current) setHomeworkLoading(false)
          }
        }, [enterLogin])

        const toggleHomework = useCallback((id) => {
          if (openHomework === id) {
            homeworkSeq.current += 1
            setOpenHomework(null)
            setHomework(null)
            setHomeworkError(null)
            setHomeworkLoading(false)
            return
          }
          taskSeq.current += 1
          setOpenHomework(id)
          setSelectedGid(null)
          setTask(null)
          setTaskError(null)
          setTaskLoading(false)
          loadHomework(id)
        }, [openHomework, loadHomework])

        /** Re-read the open homework without collapsing its card. */
        const reloadHomework = useCallback((id) => {
          loadHomework(id)
        }, [loadHomework])

        const openChallenge = useCallback(async (gid, homeworkId) => {
          const seq = ++taskSeq.current
          setSelectedGid(gid)
          setTask(null)
          setTaskError(null)
          setTaskLoading(true)
          setActiveFile(0)
          setCodeExpanded(false)
          setCopied(false)
          try {
            const data = await call(`/task?gid=${encodeURIComponent(gid)}&hw=${encodeURIComponent(homeworkId ?? '')}`)
            if (!mounted.current || seq !== taskSeq.current) return
            setTask(data)
          } catch (failure) {
            if (!mounted.current || seq !== taskSeq.current) return
            setTaskError(failure)
            if (isAuthFailure(failure)) enterLogin(failure)
          } finally {
            if (mounted.current && seq === taskSeq.current) setTaskLoading(false)
          }
        }, [enterLogin])

        /** Sign in from the top row; nothing else on the page works until this succeeds. */
        const performLogin = useCallback(async () => {
          if (credentials.login === '' || credentials.password === '') {
            setAuthMessage(t('loginEmpty'))
            return
          }
          setSigningIn(true)
          setAuthMessage('')
          setError(null)
          try {
            await call('/login', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ login: credentials.login, password: credentials.password }),
            })
            setCredentials(current => ({ ...current, password: '' }))
            setNeedLogin(false)
            setAuthIssue('')
            setHomeworkError(null)
            setTaskError(null)
            setHacks(null)
            setHacksError(null)
            const fresh = await call('/status').catch(() => null)
            if (fresh !== null && mounted.current) setStatus(fresh)
            await loadOverview(true)
            if (openHomework !== null) loadHomework(openHomework)
          } catch (failure) {
            if (!mounted.current) return
            setAuthMessage(failure.message)
            if (isAuthFailure(failure)) setNeedLogin(true)
          } finally {
            if (mounted.current) setSigningIn(false)
          }
        }, [credentials, openHomework, loadOverview, loadHomework, t])

        /** Load (or resume polling) the programming-assignment scan. */
        const loadProgramming = useCallback(async (refresh) => {
          setHacksError(null)
          if (refresh) setHacks(null)
          try {
            const data = await call(`/programming${refresh ? '?refresh=1' : ''}`)
            if (!mounted.current) return
            if (data.state === 'scanning') {
              setHackScanning(true)
              setHackProgress({ done: Number(data.done ?? 0), total: Number(data.total ?? 0) })
              return
            }
            setHackScanning(false)
            setHacks(data)
          } catch (failure) {
            if (!mounted.current) return
            setHackScanning(false)
            if (isAuthFailure(failure)) enterLogin(failure)
            else setHacksError(failure)
          }
        }, [enterLogin])

        // One poll loop for the tab: it stops as soon as the scan is cached.
        useEffect(() => {
          if (mode !== 'hacks' || hacks !== null || hacksError !== null) return undefined
          let alive = true
          const tick = () => {
            if (alive) loadProgramming(false)
          }
          tick()
          const timer = setInterval(tick, 1500)
          return () => {
            alive = false
            clearInterval(timer)
          }
        }, [mode, hacks, hacksError, loadProgramming])

        /** Open one programming assignment; `readCode` performs the platform's start call. */
        const openProblem = useCallback(async (item, readCode) => {
          setSelectedProblem(item)
          setProblem(null)
          setProblemError(null)
          setProblemLoading(true)
          setReadingCode(Boolean(readCode))
          try {
            const data = await call(
              `/problem?hw=${encodeURIComponent(item.homeworkId)}&id=${encodeURIComponent(item.identifier)}`
              + (readCode ? '&read=1' : ''),
            )
            if (mounted.current) setProblem(data)
          } catch (failure) {
            if (!mounted.current) return
            setProblemError(failure)
            if (isAuthFailure(failure)) enterLogin(failure)
          } finally {
            if (mounted.current) {
              setProblemLoading(false)
              setReadingCode(false)
            }
          }
        }, [enterLogin])

        useEffect(() => {
          if (needLogin) return undefined
          let alive = true
          call('/timer')
            .then((data) => {
              if (!alive || !mounted.current) return
              setTimer(data)
              if (typeof data?.time === 'string' && data.time !== '') setTimerTime(data.time)
            })
            .catch(() => {})
          return () => { alive = false }
        }, [needLogin])

        /** The button: hand the unfinished list to a fresh session right away. */
        const runSolve = useCallback(async () => {
          setSolving(true)
          setSolveMsg('')
          try {
            const data = await call('/run', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ scope: 'all' }),
            })
            if (!mounted.current) return
            setSolveMsg(data.ok
              ? t('runQueued').replace('{labs}', String(data.labs)).replace('{hacks}', String(data.hacks))
              : t('nothingLeft'))
          } catch (failure) {
            if (mounted.current) setSolveMsg(failure.message)
          } finally {
            if (mounted.current) setSolving(false)
          }
        }, [t])

        /** Save or turn off the daily check time. */
        const saveTimer = useCallback(async (enabled) => {
          setTimerSaved('')
          try {
            const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai'
            const data = await call('/timer', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ enabled, time: timerTime, timeZone }),
            })
            if (!mounted.current) return
            setTimer(data)
            if (typeof data?.time === 'string' && data.time !== '') setTimerTime(data.time)
            setTimerSaved(t('timerSaved'))
          } catch (failure) {
            if (mounted.current) setTimerSaved(failure.message)
          }
        }, [timerTime, t])

        const copyCode = useCallback(async () => {
          const file = task?.files?.[activeFile]
          if (!file?.content) return
          try {
            await navigator.clipboard.writeText(file.content)
            setCopied(true)
            return
          } catch {
            // Fall through: a page served over plain http has no clipboard API.
          }
          try {
            const area = document.createElement('textarea')
            area.value = file.content
            area.setAttribute('readonly', '')
            area.style.position = 'fixed'
            area.style.opacity = '0'
            document.body.appendChild(area)
            area.select()
            const ok = document.execCommand('copy')
            document.body.removeChild(area)
            setCopied(ok)
          } catch {
            setCopied(false)
          }
        }, [task, activeFile])

        const errorBox = (key, failure, retry) => h('div', { className: 'edv-error-box', key, role: 'alert' },
          h('span', { className: 'edv-error-title' }, t('errorTitle')),
          h('p', { className: 'edv-error' }, failure?.message ?? String(failure)),
          retry !== undefined ? h('div', { className: 'edv-actions' },
            h('button', { className: 'edv-btn is-small', onClick: retry }, t('retry'))) : null)

        const challengeRows = (hw) => {
          if (homeworkLoading) return h('p', { className: 'edv-loading' }, t('loading'))
          if (homeworkError !== null) {
            return errorBox(`err-${hw.id}`, homeworkError, () => reloadHomework(hw.id))
          }
          if (homework === null || homework.id !== hw.id) {
            return h('p', { className: 'edv-loading' }, t('loading'))
          }
          return h('ul', { className: 'edv-challenges' }, homework.challenges.map(item => {
            const kind = item.kind === 'choice' ? t('choice') : `${item.files.length} ${t('filesUnit')}`
            const state = item.passed ? t('passed') : t('notPassed')
            return h('li', { key: item.gid },
              h('button', {
                className: `edv-challenge${selectedGid === item.gid ? ' is-active' : ''}`,
                onClick: () => openChallenge(item.gid, hw.id),
                'aria-current': selectedGid === item.gid ? 'true' : undefined,
                'aria-label': `${item.index}. ${item.title} — ${state} — ${kind}`,
              },
              h('span', { className: `edv-dot${item.passed ? ' is-pass' : ''}`, 'aria-hidden': 'true' }),
              h('span', { className: 'edv-ch-title' }, `${item.index}. ${item.title}`),
              h('span', { className: 'edv-ch-meta' }, kind)))
          }))
        }

        const homeworkRow = (hw) => {
          const open = openHomework === hw.id
          const deadline = hw.deadline === null ? null : deadlineOf(hw.deadline, t)
          return h('div', { className: `edv-hw${open ? ' is-open' : ''}`, key: hw.id },
            h('button', {
              className: 'edv-hw-btn',
              onClick: () => toggleHomework(hw.id),
              'aria-expanded': open,
            },
            h('span', { className: 'edv-hw-top' },
              h('span', { className: 'edv-hw-name' },
                h('span', { className: `edv-chevron${open ? ' is-open' : ''}`, 'aria-hidden': 'true' }, '▶'),
                hw.name),
              h('span', { className: `edv-count${hw.finished ? ' is-full' : ''}` }, `${hw.passed}/${hw.total}`)),
            h(ProgressBar, {
              passed: hw.passed,
              total: hw.total,
              label: `${hw.name} ${hw.passed}/${hw.total}`,
            }),
            deadline !== null
              ? h('span', { className: `edv-deadline${deadline.tone}` }, deadline.text)
              : null),
            open ? challengeRows(hw) : null)
        }

        const courseList = () => {
          if (overview === null) {
            return loading ? h('p', { className: 'edv-loading' }, t('loading')) : null
          }
          const courses = overview.courses ?? []
          if (courses.length === 0) return h('p', { className: 'edv-empty' }, t('empty'))
          return courses.map(course => {
            const total = course.homeworks.reduce((sum, item) => sum + item.total, 0)
            const passed = course.homeworks.reduce((sum, item) => sum + item.passed, 0)
            const head = h('div', { className: 'edv-course-head', key: `head-${course.identifier}` },
              h('span', { className: 'edv-course-name' }, course.name),
              h('span', { className: 'edv-course-count' },
                total > 0 ? `${passed}/${total} · ` : '',
                `${course.homeworks.length} ${t('homeworksUnit')}`))
            const body = course.error
              ? errorBox(`course-${course.identifier}`, { message: course.error }, () => loadOverview(true))
              : course.homeworks.length === 0
                ? h('p', { className: 'edv-empty' }, t('emptyCourse'))
                : course.homeworks.map(homeworkRow)
            return h('div', { className: 'edv-course', key: course.identifier }, head, body)
          })
        }

        const summary = () => {
          if (overview === null) return null
          const totals = overview.totals ?? { challenges: 0, passed: 0, homeworks: 0 }
          const percent = totals.challenges > 0 ? Math.round((totals.passed / totals.challenges) * 100) : 0
          return h('section', { className: 'edv-summary' },
            h('div', { className: 'edv-summary-top' },
              h('div', null,
                h('div', { className: 'edv-summary-label' }, t('total')),
                h('div', { className: 'edv-summary-value' },
                  `${totals.passed}/${totals.challenges}`,
                  h('small', null, t('challengesUnit')))),
              h('div', { className: 'edv-summary-meta' },
                `${percent}% · `,
                `${overview.courses.length} ${t('coursesUnit')} · `,
                `${totals.homeworks} ${t('homeworksUnit')}`,
                totals.challenges > 0 && totals.passed >= totals.challenges ? ` · ${t('allPassed')}` : '')),
            h(ProgressBar, {
              passed: totals.passed,
              total: totals.challenges,
              label: `${totals.passed}/${totals.challenges} ${t('challengesUnit')}`,
            }))
        }

        const taskDetail = () => {
          if (taskLoading) return h('p', { className: 'edv-empty is-panel' }, t('readCode'))
          if (taskError !== null) {
            return errorBox('task-error', taskError, () => {
              if (selectedGid !== null) openChallenge(selectedGid, openHomework)
            })
          }
          if (task === null) {
            const waiting = openHomework !== null && homeworkLoading
            const title = openHomework === null ? t('chooseHomework') : t('chooseChallenge')
            const hint = openHomework === null ? t('chooseHint') : t('chooseChallengeHint')
            return h('div', null,
              h('p', { className: 'edv-empty is-panel', style: { fontWeight: 600 } },
                waiting ? t('loading') : title),
              waiting ? null : h('p', { className: 'edv-empty', style: { textAlign: 'center' } }, hint))
          }

          const files = Array.isArray(task.files) ? task.files : []
          const current = files[activeFile] ?? null
          const questions = Array.isArray(task.questions) ? task.questions : []
          const fileTotal = Number(task.fileTotal ?? files.length)
          const showCode = files.length > 0 || task.kind !== 'choice'
          const navigation = []
          if (task.prev) {
            navigation.push(h('button', {
              key: 'prev',
              className: 'edv-btn is-small',
              onClick: () => openChallenge(task.prev, task.homeworkId),
            }, `← ${t('prev')}`))
          }
          if (task.next) {
            navigation.push(h('button', {
              key: 'next',
              className: 'edv-btn is-small',
              onClick: () => openChallenge(task.next, task.homeworkId),
            }, `${t('next')} →`))
          }

          return h('div', { className: 'edv-task' },
            h('div', { className: 'edv-task-head' },
              h('h3', { className: 'edv-task-title' }, task.title),
              h('div', { className: 'edv-badges' },
                h('span', { className: `edv-badge ${task.passed ? 'is-pass' : 'is-fail'}` },
                  task.passed ? t('passed') : t('notPassed')),
                task.score !== null && task.score !== undefined
                  ? h('span', { className: 'edv-badge', key: 'score' }, `${t('score')} ${task.score}`)
                  : null,
                task.attempts !== null && task.attempts !== undefined
                  ? h('span', { className: 'edv-badge', key: 'attempts' }, `${t('attempts')} ${task.attempts}`)
                  : null,
                h('span', { className: 'edv-badge', key: 'kind' },
                  task.kind === 'choice' ? t('choice') : `${fileTotal} ${t('filesUnit')}`))),
            task.statement !== ''
              ? h('section', { className: 'edv-section' },
                h('h4', { className: 'edv-section-title' }, t('statement')),
                h('pre', { className: 'edv-statement' }, task.statement))
              : questions.length > 0 || files.length > 0
                ? null
                : h('section', { className: 'edv-section' },
                  h('h4', { className: 'edv-section-title' }, t('statement')),
                  h('p', { className: 'edv-empty' }, t('noStatement'))),
            questions.length > 0
              ? h('section', { className: 'edv-section' },
                h('h4', { className: 'edv-section-title' }, `${t('questions')} · ${questions.length}`),
                h('ol', { className: 'edv-questions' }, questions.map(question => h('li', {
                  key: question.position,
                  className: 'edv-question',
                },
                h('div', { className: 'edv-q-title' }, `${question.position}. ${question.title}`),
                h('ul', { className: 'edv-options' }, question.options.map((option, optionIndex) => {
                  const letter = String.fromCharCode(65 + optionIndex)
                  const picked = question.answer !== null
                    && question.answer !== undefined
                    && String(question.answer).includes(letter)
                  return h('li', {
                    key: optionIndex,
                    className: `edv-option${picked ? ' is-picked' : ''}`,
                  },
                  h('span', { className: 'edv-option-key' }, letter),
                  h('span', null, option))
                })),
                question.answer !== null && question.answer !== undefined && question.answer !== ''
                  ? h('div', { className: 'edv-q-answer' }, `${t('yourAnswer')} ${question.answer}`)
                  : null))))
              : null,
            showCode
              ? h('section', { className: 'edv-section' },
                h('div', { className: 'edv-section-head' },
                  h('h4', { className: 'edv-section-title' }, t('code')),
                  files.length > 1
                    ? h('div', { className: 'edv-tabs' }, files.map((file, index) => h('button', {
                      key: file.path,
                      className: `edv-tab${index === activeFile ? ' is-active' : ''}`,
                      onClick: () => { setActiveFile(index); setCopied(false) },
                    }, file.path)))
                    : null,
                  h('button', {
                    className: 'edv-btn is-small',
                    onClick: () => setCodeExpanded(value => !value),
                    disabled: current === null || Boolean(current.error),
                  }, codeExpanded ? t('collapseCode') : t('expandCode')),
                  h('button', {
                    className: 'edv-btn is-small',
                    onClick: copyCode,
                    disabled: !current?.content,
                  }, copied ? t('copied') : t('copy'))),
                task.skeleton === true
                  ? h('p', { className: 'edv-note', role: 'note' }, t('skeletonNote'))
                  : null,
                current === null
                  ? h('p', { className: 'edv-empty' }, t('noCode'))
                  : current.error
                    ? h('p', { className: 'edv-error' }, `${current.path}: ${current.error}`)
                    : h('pre', {
                      className: `edv-code${codeExpanded ? ' is-expanded' : ''}`,
                      spellCheck: false,
                      tabIndex: 0,
                      role: 'region',
                      'aria-label': current.path,
                    }, current.content),
                current !== null && !current.error
                  ? h('span', { className: 'edv-file-meta' },
                    `${current.path} · ${lineCount(current.content)} ${t('lines')}`,
                    current.truncated ? ` · ${t('truncated')}` : '',
                    fileTotal > files.length ? ` · ${t('moreFiles')} ${files.length}/${fileTotal}` : '')
                  : null)
              : null,
            task.compileOutput
              ? h('details', { className: 'edv-compile' },
                h('summary', null, t('compileOutput')),
                h('pre', { className: 'edv-pre' }, task.compileOutput))
              : null,
            navigation.length > 0 ? h('div', { className: 'edv-actions' }, navigation) : null)
        }

        /** The top login row: the whole page stays inert until it succeeds. */
        const authRow = () => {
          const signedIn = overview !== null && !needLogin
          const stateText = signingIn
            ? t('signingIn')
            : signedIn
              ? `${t('signedInAs')} ${status?.account ?? ''}`
              : authIssue === 'SESSION_EXPIRED'
                ? t('expired')
                : t('notSignedIn')
          return h('div', { className: 'edv-auth' },
            h('div', { className: 'edv-auth-fields' },
              h('label', { className: 'edv-field is-inline' },
                h('span', null, t('phone')),
                h('input', {
                  className: 'edv-input is-auth',
                  value: credentials.login,
                  inputMode: 'tel',
                  autoComplete: 'username',
                  placeholder: status?.loginHint ?? '',
                  onChange: event => setCredentials(current => ({ ...current, login: event.target.value })),
                })),
              h('label', { className: 'edv-field is-inline' },
                h('span', null, t('password')),
                h('input', {
                  className: 'edv-input is-auth',
                  type: 'password',
                  value: credentials.password,
                  autoComplete: 'current-password',
                  placeholder: t('passwordPlaceholder'),
                  onChange: event => setCredentials(current => ({ ...current, password: event.target.value })),
                })),
              h('button', {
                className: 'edv-btn is-primary',
                type: 'button',
                onClick: performLogin,
                disabled: signingIn,
              }, signingIn ? t('signingIn') : t('signIn'))),
            h('div', { className: 'edv-auth-state' },
              h('span', { className: signedIn ? 'edv-auth-ok' : 'edv-auth-bad' }, stateText),
              authMessage !== '' && !signedIn
                ? h('span', { className: 'edv-error', role: 'alert' }, authMessage)
                : null))
        }

        const labsGaps = (overview?.courses ?? [])
          .reduce((total, course) => total + course.homeworks.filter(homework => !homework.finished).length, 0)
        const hacksCount = Array.isArray(hacks?.items) ? hacks.items.length : 0
        const hackGroups = Array.isArray(hacks?.items)
          ? new Set(hacks.items.map(item => item.homeworkId)).size
          : 0
        /** Groups that can still be submitted to; expired ones stay visible but idle. */
        const hackOpenGroups = Array.isArray(hacks?.items)
          ? new Set(hacks.items
            .filter(item => item.timeStatus === 1 || /提交中/.test(String(item.status ?? '')))
            .map(item => item.homeworkId)).size
          : 0

        const actionBar = () => {
          const hasWork = labsGaps > 0 || hackOpenGroups > 0
          const info = []
          if (labsGaps > 0) info.push(t('labsLeft').replace('{n}', String(labsGaps)))
          if (hackOpenGroups > 0) info.push(t('hacksLeft').replace('{n}', String(hackOpenGroups)))
          if (hackGroups > hackOpenGroups) {
            info.push(t('hacksExpired').replace('{n}', String(hackGroups - hackOpenGroups)))
          }
          return h('div', { className: 'edv-bar-actions' },
            h('div', { className: 'edv-bar-info' },
              h('span', { className: 'edv-bar-count' }, hasWork ? info.join(' · ') : t('nothingLeft')),
              solveMsg
                ? h('span', { className: 'edv-bar-msg', role: 'status' }, solveMsg)
                : h('span', { className: 'edv-bar-sub' }, t('autoNote'))),
            h('div', { className: 'edv-bar-buttons' },
              h('button', {
                className: 'edv-btn is-primary',
                disabled: solving || !hasWork,
                onClick: runSolve,
              }, solving ? t('solving') : t('solveNow')),
              timer?.available === false
                ? h('span', { className: 'edv-hint' }, t('timerNone'))
                : h('label', { className: 'edv-timer' },
                  h('span', null, t('timerLabel')),
                  h('input', {
                    type: 'time',
                    className: 'edv-input is-time',
                    value: timerTime,
                    'aria-label': t('timerLabel'),
                    onChange: event => setTimerTime(event.target.value),
                  }),
                  h('button', { className: 'edv-btn is-small', onClick: () => saveTimer(true) }, t('timerSave')),
                  timer?.enabled && timer?.owned !== false
                    ? h('button', { className: 'edv-btn is-small', onClick: () => saveTimer(false) }, t('timerOff'))
                    : null,
                  timerSaved
                    ? h('span', { className: 'edv-hint' }, timerSaved)
                    : h('span', { className: 'edv-hint' },
                      timer?.owned === false
                        ? t('timerForeign').replace('{title}', timer?.title ?? '')
                        : t('timerHint')))))
        }

        const segment = (id, label, badge) => h('button', {
          key: id,
          className: `edv-seg${mode === id ? ' is-active' : ''}`,
          role: 'tab',
          'aria-selected': mode === id,
          onClick: () => setMode(id),
        },
        h('span', null, label),
        badge ? h('span', { className: 'edv-seg-count' }, badge) : null)

        const tabRow = () => h('div', { className: 'edv-segs', role: 'tablist' },
          segment('labs', t('tabLabs'), overview !== null
            ? `${overview.totals.passed}/${overview.totals.challenges}`
            : ''),
          segment('hacks', t('tabHacks'), hacks !== null && Array.isArray(hacks.items)
            ? String(hacks.items.length)
            : ''))

        const hacksList = () => {
          if (hacksError !== null) {
            return errorBox('hacks-error', hacksError, () => loadProgramming(true))
          }
          if (hacks === null || hackScanning) {
            const total = Number(hackProgress.total ?? 0)
            const done = Number(hackProgress.done ?? 0)
            return h('div', { className: 'edv-scan' },
              h('p', { className: 'edv-loading' },
                `${t('hackScanning')} ${total > 0 ? `· ${done}/${total}` : '…'}`),
              h(ProgressBar, {
                passed: done,
                total: total > 0 ? total : 1,
                label: t('hackScanning'),
              }),
              h('p', { className: 'edv-empty' }, t('hackScanHint')))
          }
          const items = Array.isArray(hacks.items) ? hacks.items : []
          if (items.length === 0) return h('p', { className: 'edv-empty' }, t('hackEmpty'))

          // The platform gives a programming assignment no title of its own, so
          // each group is keyed by its homework id and led by its first problem.
          const groups = new Map()
          for (const item of items) {
            const key = String(item.homeworkId)
            if (!groups.has(key)) {
              groups.set(key, {
                homeworkId: item.homeworkId,
                title: item.name,
                status: item.status,
                items: [],
              })
            }
            groups.get(key).items.push(item)
          }
          for (const group of groups.values()) {
            group.totalScore = group.items.reduce((sum, entry) => sum + (Number(entry.score) || 0), 0)
          }

          return h('div', { className: 'edv-hacks' }, [...groups.values()].map(group => {
            const open = openHack === group.homeworkId
            const multi = group.items.length > 1
            const first = group.items[0]
            const passed = Number(first.homeworkPassed ?? 0)
            const count = Number(first.homeworkCount ?? group.items.length)
            const rawTime = String(first.homeworkStatusTime ?? '')
            const remaining = /提交剩余时间/.test(rawTime)
              ? rawTime.replace(/^.*?提交剩余时间[:：]\s*/, '').trim()
              : ''
            const openRow = () => {
              if (!multi) openProblem(first, false)
              else setOpenHack(open ? null : group.homeworkId)
            }
            const activeInGroup = selectedProblem !== null
              && String(selectedProblem.homeworkId) === String(group.homeworkId)
            return h('div', {
              key: group.homeworkId,
              className: `edv-hack-row${activeInGroup ? ' is-active' : ''}${open ? ' is-open' : ''}`,
            },
            h('div', { className: 'edv-hack-row-main' },
              group.status ? h('span', { className: 'edv-badge' }, group.status) : null,
              multi
                ? h('span', { className: `edv-chevron${open ? ' is-open' : ''}`, 'aria-hidden': 'true' }, '▶')
                : null,
              h('button', {
                className: 'edv-hack-name',
                onClick: openRow,
                title: group.title,
                'aria-expanded': multi ? open : undefined,
              }, group.title),
              h('span', { className: 'edv-hack-progress' }, `${passed}/${count}`),
              remaining !== ''
                ? h('span', { className: 'edv-hack-time' }, remaining)
                : null),
            open && multi
              ? h('div', { className: 'edv-hack-group' }, group.items.map(item => {
                const active = selectedProblem !== null
                  && String(selectedProblem.homeworkId) === String(item.homeworkId)
                  && selectedProblem.identifier === item.identifier
                return h('div', {
                  key: `${item.homeworkId}-${item.identifier}`,
                  className: `edv-hack${active ? ' is-active' : ''}`,
                },
                h('button', {
                  className: 'edv-hack-btn',
                  onClick: () => openProblem(item, false),
                  'aria-current': active ? 'true' : undefined,
                }, item.name),
                h('span', { className: 'edv-hack-meta' },
                  item.score !== null && item.score !== undefined
                    ? h('span', null, `${t('hackScore')} ${item.score}`)
                    : null,
                  item.difficulty !== null && item.difficulty !== undefined
                    ? h('span', null, `${t('hackDifficulty')} ${item.difficulty}`)
                    : null,
                  item.submitInfo ? h('span', null, `${t('hackClass')} ${item.submitInfo}`) : null))
              }))
              : null)
          }))
        }

        const problemDetail = () => {
          if (problemLoading) {
            return h('p', { className: 'edv-empty is-panel' }, readingCode ? t('hackReading') : t('loading'))
          }
          if (problemError !== null) {
            return errorBox('problem-error', problemError, () => {
              if (selectedProblem !== null) openProblem(selectedProblem, false)
            })
          }
          if (problem === null) {
            return h('div', null,
              h('p', { className: 'edv-empty is-panel', style: { fontWeight: 600 } }, t('chooseChallenge')),
              h('p', { className: 'edv-empty', style: { textAlign: 'center' } }, t('hackScanHint')))
          }
          const code = typeof problem.code === 'string' && problem.code !== '' ? problem.code : null
          return h('div', { className: 'edv-task' },
            h('div', { className: 'edv-task-head' },
              h('h3', { className: 'edv-task-title' }, problem.name),
              h('div', { className: 'edv-badges' },
                problem.status ? h('span', { className: 'edv-badge' }, problem.status) : null,
                problem.score !== null && problem.score !== undefined
                  ? h('span', { className: 'edv-badge' }, `${t('hackScore')} ${problem.score}`)
                  : null,
                problem.difficulty !== null && problem.difficulty !== undefined
                  ? h('span', { className: 'edv-badge' }, `${t('hackDifficulty')} ${problem.difficulty}`)
                  : null,
                problem.platformMarked === true
                  ? h('span', { className: 'edv-badge' }, t('hackMarked'))
                  : null)),
            h('section', { className: 'edv-section' },
              h('h4', { className: 'edv-section-title' }, t('statement')),
              problem.description
                ? h('pre', { className: 'edv-statement' }, problem.description)
                : h('p', { className: 'edv-empty' }, t('noStatement'))),
            h('section', { className: 'edv-section' },
              h('div', { className: 'edv-section-head' },
                h('h4', { className: 'edv-section-title' }, t('code')),
                h('button', {
                  className: 'edv-btn is-small',
                  onClick: () => openProblem(problem, true),
                  disabled: readingCode,
                }, readingCode ? t('hackReading') : t('hackReadCode'))),
              code !== null
                ? h('pre', { className: `edv-code${codeExpanded ? ' is-expanded' : ''}`, spellCheck: false }, code)
                : h('p', { className: 'edv-empty' }, t('hackNoCode'))))
        }

        const stampSource = mode === 'hacks' ? hacks?.scannedAt : overview?.fetchedAt
        const stamp = stampSource ? h('span', { className: 'edv-stamp' }, `${t('updatedAt')} ${clockOf(stampSource)}`) : null

        return h('div', { className: 'edv-shell' },
          h('div', { className: 'edv-page' },
          h('style', null, STYLE),
          h('header', { className: 'edv-header' },
            h('div', null,
              h('h2', { className: 'edv-title' }, t('title')),
              h('p', { className: 'edv-subtitle' }, t('subtitle'))),
            h('div', { className: 'edv-header-actions' },
              stamp,
              h('button', {
                className: 'edv-btn',
                onClick: () => {
                  if (mode === 'hacks') loadProgramming(true)
                  else loadOverview(true)
                },
                disabled: needLogin || (mode === 'hacks' ? hackScanning : loading),
              }, (mode === 'hacks' ? hackScanning : loading) ? t('loading') : t('refresh')))),
          authRow(),
          overview !== null && !needLogin
            ? h('div', { className: 'edv-main' },
              actionBar(),
              tabRow(),
              mode === 'labs'
                ? h('div', { className: 'edv-labs' },
                  summary(),
                  error !== null ? errorBox('overview-error', error, () => loadOverview(true)) : null,
                  h('div', { className: 'edv-grid' },
                    h('section', { className: 'edv-list' }, courseList()),
                    h('section', { className: 'edv-detail' }, taskDetail())))
                : h('div', { className: 'edv-grid' },
                  h('section', { className: 'edv-list' }, hacksList()),
                  h('section', { className: 'edv-detail' }, problemDetail())))
            : h('p', { className: 'edv-empty is-panel' }, t('loginRequired'))))
      }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const Page = createPage(ctx)
        const label = () => {
          const locale = String(ctx.locale?.getSnapshot?.()?.active ?? 'en')
          return locale.toLowerCase().startsWith('zh') ? MESSAGES.zh.nav : MESSAGES.en.nav
        }

        // The panel itself: `main` is keyed by the sidebar entry id, and the
        // sidebar's panel list owns the button that dispatches that id.
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: 'educoder',
        }, Page))

        // The sidebar row: one entry id, its glyph, and the label the sidebar
        // resolves for the tooltip. `order` places it beside the other panels.
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'educoder',
          order: 30,
          label,
        }, PanelIcon))

        // The same page under Settings, for profiles whose sidebar hides panels.
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'educoder',
          order: 30,
          label,
        }, Page))
      },
    }
  },
})