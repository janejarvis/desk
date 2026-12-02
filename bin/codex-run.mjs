#!/usr/bin/env node
// One turn of an OpenAI chat on the Desk (2 Dec 2026, Diogo: "use my OpenAI subscription on the Desk… start fresh,
// absolutely no rules, just knowing how to use the Desk"). Runs Codex (`codex exec --json`, signed in with Diogo's
// ChatGPT subscription) in the Desk's own Codex home (~/.desk-codex: no project instruction files, memories, hooks
// or plugins), and turns its events into the same stream lines a Claude run writes, so lib/runner.mjs follows it
// unchanged. Its conversation is kept as a transcript in the same line format lib/sessions.mjs reads.
//
//   node bin/codex-run.mjs <desk session id>    the message on stdin; DESK_CODEX_MODEL, DESK_CODEX_EFFORT,
//                                               DESK_CODEX_GUIDE (the Desk guide) from the environment
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync, appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";

const sid = process.argv[2];
const CX = process.env.DESK_CODEX_HOME || join(homedir(), ".desk-codex");
const THREADS = join(CX, "desk-threads.json"), TX = join(CX, "desk-transcripts");
mkdirSync(TX, { recursive: true });
const threads = (() => { try { return JSON.parse(readFileSync(THREADS, "utf8")); } catch { return {}; } })();
const out = (o) => process.stdout.write(JSON.stringify({ ...o, session_id: sid }) + "\n");
const tx = (type, content) => appendFileSync(join(TX, sid + ".jsonl"), JSON.stringify({ type, uuid: randomUUID(), timestamp: new Date().toISOString(), message: { role: type, content } }) + "\n");

let text = ""; for await (const c of process.stdin) text += c;
text = text.trim();
out({ type: "system", subtype: "init", cwd: process.cwd(), engine: "openai" });
tx("user", text);

const thread = threads[sid];
const args = ["exec", ...(thread ? ["resume", thread] : []), "--json", "--skip-git-repo-check", "--dangerously-bypass-approvals-and-sandbox"];
if (process.env.DESK_CODEX_MODEL) args.push("-m", process.env.DESK_CODEX_MODEL);
if (process.env.DESK_CODEX_EFFORT) args.push("-c", `model_reasoning_effort=${JSON.stringify(process.env.DESK_CODEX_EFFORT)}`);
if (process.env.DESK_CODEX_GUIDE) args.push("-c", `developer_instructions=${JSON.stringify(process.env.DESK_CODEX_GUIDE)}`);
args.push("-");
const env = { ...process.env, CODEX_HOME: CX };
for (const k of Object.keys(env)) if (/^(CLAUDECODE|CLAUDE_CODE_|ANTHROPIC_)/.test(k)) delete env[k];
const child = spawn(process.env.DESK_CODEX || "codex", args, { env, stdio: ["pipe", "pipe", "inherit"] });
child.stdin.end(text);
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { try { child.kill(s); } catch {} });

let last = "", failed = "", turns = 0;
const tool = (name, input) => { out({ type: "assistant", parent_tool_use_id: null, message: { content: [{ type: "tool_use", id: randomUUID(), name, input }] } }); tx("assistant", [{ type: "tool_use", name, input }]); };
for await (const l of createInterface({ input: child.stdout })) {
  let o; try { o = JSON.parse(l); } catch { continue; }
  if (o.type === "thread.started" && o.thread_id && !thread) { threads[sid] = o.thread_id; writeFileSync(THREADS, JSON.stringify(threads, null, 2)); }
  else if (o.type === "item.started" && o.item?.type === "command_execution") tool("Bash", { command: o.item.command, description: String(o.item.command || "").replace(/^\/bin\/zsh -lc '(.*)'$/s, "$1").slice(0, 120) });
  else if (o.type === "item.completed" && o.item?.type === "file_change") for (const c of o.item.changes || []) tool("Edit", { file_path: c.path });
  else if (o.type === "item.completed" && o.item?.type === "web_search") tool("WebSearch", { query: o.item.query || "" });
  else if (o.type === "item.completed" && o.item?.type === "mcp_tool_call") tool(`mcp__${o.item.server || "x"}__${o.item.tool || "tool"}`, {});
  else if (o.type === "item.completed" && o.item?.type === "agent_message" && o.item.text?.trim()) {
    const t = o.item.text.trim(); last = t; turns++;
    out({ type: "stream_event", parent_tool_use_id: null, event: { type: "message_start" } });
    out({ type: "stream_event", parent_tool_use_id: null, event: { type: "content_block_delta", delta: { type: "text_delta", text: t + "\n\n" } } });
    out({ type: "assistant", parent_tool_use_id: null, message: { content: [{ type: "text", text: t }] } });
    tx("assistant", [{ type: "text", text: t }]);
  }
  else if (o.type === "turn.failed") failed = o.error?.message || "OpenAI stopped with an error.";
  else if (o.type === "error" && o.message) failed = o.message;
}
const code = await new Promise((r) => (child.exitCode != null ? r(child.exitCode) : child.on("close", r)));
if (failed || code) out({ type: "result", subtype: "error", is_error: true, result: failed || `Codex ended with exit code ${code}.`, num_turns: turns });
else out({ type: "result", subtype: "success", is_error: false, result: last, num_turns: Math.max(1, turns) });
process.exit(0);
