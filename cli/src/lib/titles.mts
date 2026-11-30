// Session + terminal title that follows the task: `<short> · <#712 | ED-712> · <branch> [· PR #<n>] [✓]`.
// The Claude Code session is renamed the way `/rename` does it: a custom-title record appended to the
// session's transcript. The terminal tab is set with an escape sequence, or on Windows by attaching to the
// console of the Claude process. Inside herdr, its workspace, tab and pane are named through the herdr CLI.
import { appendFileSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fillTemplate, type FlowConfig } from "./config.mjs";
import { tempFile } from "./globals.mjs";
import { c, info, step } from "./output.mjs";
import { IS_WIN, tryRun } from "./proc.mjs";
import { ticketRef } from "./tickets.mjs";
import { claudeProjectsDir } from "./usage.mjs";

export const SEP = " · ";

/** title.format filled: {ticket} is the key, {ref} how it's written (`#712`, `ED-712`). */
export const baseTitle = (config: FlowConfig, ticket: string, branch: string, short: string): string =>
  fillTemplate(config.title.format, { ticket, ref: ticketRef(config, ticket), branch, short });

export const withPr = (base: string, pr: number | string, merged = false): string => `${base}${SEP}PR #${pr}${merged ? " ✓" : ""}`;

/** Append a custom-title record to the calling session's transcript. False when there is no session. */
export const renameSession = (title: string, sessionId = process.env.CLAUDE_CODE_SESSION_ID): boolean => {
  if (!sessionId) return false;
  const root = claudeProjectsDir();
  if (!existsSync(root)) return false;
  // Search every project dir: the session may have started in another checkout than the cwd.
  const transcript = readdirSync(root).map((d) => path.join(root, d, `${sessionId}.jsonl`)).find((f) => existsSync(f));
  if (!transcript) return false;
  appendFileSync(transcript, `${JSON.stringify({ type: "custom-title", customTitle: title, sessionId })}\n`);
  return true;
};

// Tool commands run detached from the console that hosts Claude Code, so attach to that process's console.
const WIN_TITLE_PS1 = `param([string]$Title, [int]$TargetPid)
Add-Type -Namespace Win32 -Name Console -MemberDefinition @'
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool FreeConsole();
[DllImport("kernel32.dll", SetLastError = true)] public static extern bool AttachConsole(uint pid);
[DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] public static extern bool SetConsoleTitle(string title);
'@
[void][Win32.Console]::FreeConsole()
if (-not [Win32.Console]::AttachConsole([uint32]$TargetPid)) { exit 1 }
if (-not [Win32.Console]::SetConsoleTitle($Title)) { exit 1 }
[void][Win32.Console]::FreeConsole()
`;

export const setTerminalTitle = (title: string): boolean => {
  if (IS_WIN) {
    const pid = process.env.CLAUDE_PID;
    if (!pid) return false;
    const script = tempFile("title.ps1", WIN_TITLE_PS1);
    return tryRun("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script, "-Title", title, "-TargetPid", pid]) !== null;
  }
  process.stderr.write(`\u001b]0;${title}\u0007`);
  return true;
};

/** A tab as `herdr tab list` reports it. */
export interface HerdrTab {
  tab_id: string;
  number?: number;
  label?: string;
}

/**
 * The workspace is this tab's to name when no other tab of it is named after a task: herdr labels a tab with
 * its number until something renames it (#65). So the first task in a shared workspace names it, and a second
 * task never takes it over. False when the tab list can't be read.
 */
export const mayNameWorkspace = (tabs: readonly HerdrTab[] | null, tabId: string | undefined): boolean =>
  tabs !== null && tabs.every((t) => t.tab_id === tabId || !t.label || t.label === String(t.number ?? t.label.match(/^\d+$/)?.[0]));

/** The tabs of a herdr workspace, from `herdr tab list`; null when herdr does not say. */
const herdrTabs = (herdr: string, workspaceId: string): HerdrTab[] | null => {
  const out = tryRun(herdr, ["tab", "list", "--workspace", workspaceId]);
  try {
    const tabs = out ? JSON.parse(out)?.result?.tabs : undefined;
    return Array.isArray(tabs) ? tabs : null;
  } catch {
    return null;
  }
};

/**
 * The herdr label: the title without the branch, which herdr's narrow sidebar would cut the rest off for, and
 * with the context name first so it is what shows. `lease expiry · #712 · PR #9`.
 */
export const herdrLabel = (title: string, branch?: string): string => {
  const parts = title.split(SEP).filter((p) => !branch || p !== branch);
  const ref = parts.findIndex((p) => /^(#\d+|[A-Z][A-Z0-9]*-\d+)$/.test(p));
  // A title stored before the context-first order (`#712 · short`) is reordered to put the context first.
  if (ref === 0 && parts.length > 1 && !/^PR #/.test(parts[1]!)) [parts[0], parts[1]] = [parts[1]!, parts[0]!];
  return parts.join(SEP);
};

/**
 * Inside herdr, the workspace (the name in its sidebar), the tab and the pane (the terminal, beside its agent)
 * carry their own labels, which the terminal title does not change: name them all over herdr's CLI. The
 * workspace only when no other tab is named after a task (mayNameWorkspace), or it would be named after one
 * task of several. False when not in herdr or herdr refused every rename.
 */
export const renameHerdr = (label: string, env = process.env): boolean => {
  if (env.HERDR_ENV !== "1") return false;
  const herdr = env.HERDR_BIN_PATH || "herdr";
  const ws = env.HERDR_WORKSPACE_ID;
  const renamed = [
    ws && mayNameWorkspace(herdrTabs(herdr, ws), env.HERDR_TAB_ID) ? tryRun(herdr, ["workspace", "rename", ws, label]) : null,
    env.HERDR_TAB_ID ? tryRun(herdr, ["tab", "rename", env.HERDR_TAB_ID, label]) : null,
    env.HERDR_PANE_ID ? tryRun(herdr, ["pane", "rename", env.HERDR_PANE_ID, label]) : null,
  ];
  return renamed.some((r) => r !== null);
};

/** Set every title for the task. `branch` lets herdr's labels leave it out. */
export const applyTitles = (config: FlowConfig, title: string, branch?: string): void => {
  step(title);
  if (!config.title.enabled) return;
  const session = renameSession(title);
  setTerminalTitle(title);
  renameHerdr(herdrLabel(title, branch));
  if (!session && process.env.CLAUDECODE) info(c.dim("(session not renamed: no CLAUDE_CODE_SESSION_ID)"));
};
