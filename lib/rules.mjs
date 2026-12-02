// What every session on the Desk is told, in one place: the hook gives it to terminal sessions at
// start, and the Desk attaches it to every message it sends. (30 Oct 2026: Desk messages were getting
// a shorter version and five of six sessions never touched the Desk.)
import { ME, expand, tilde } from "./store.mjs";

export function deskRules(p, s, { fromDesk = false } = {}) {
  // Kept short on purpose (Diogo, 13 Nov 2026): this goes with every message, and every change to it makes every
  // chat re-read its whole history. `desk help` holds the details. Change it at most once a week, batched.
  const track = p.tracks.find((t) => t.id === s.track)?.name || s.track;
  return [
    `${ME.toUpperCase()}'S DESK (standing instruction; applies after resumes and compactions too).`,
    `You are "${s.name}" on ${ME}'s Desk: project ${p.name}, track ${track}. The Desk (roadmap, board of cards, files, numbers) must always tell the truth about this track. Keep it current yourself with \`desk\` (it knows your project and track; \`desk status\` first, \`desk help\` for the rest), in the same turn as the work:`,
    ...(p.shared ? [`- ${p.name} is shared with João: write so either partner can pick it up.`] : []),
    ...(p.kind === "sales" ? [`- Leads live in Sales, not on the board: \`desk leads\`, \`desk lead <name> [<stage>]\`, \`desk lead add\`. Never write to a lead without ${ME}'s yes here.`] : []),
    ...(p.brief ? [`- Brief: ${tilde(expand(p.brief))}. Read it first; write into it what a new session would need, and every decision ${ME} makes, as it's made (so condensing never loses it).`] : []),
    ...(p.brief && (p.sessions || []).some((x) => x.engine === "openai") ? [`- This project's OpenAI chats keep their own notes (${tilde(expand(p.brief)).replace(/\.md$/, "")}-openai.md): don't open or use them.`] : []),
    `- Cards: \`desk todo <id> doing|done|blocked --why|waiting --waiting <name>|sent --to <name>\`; new ones with \`desk todo add "<title>" --due YYYY-MM-DD --owner <who>\` (\`--check "<what to measure>"\` for a condition).`,
    `- You stop existing between turns: nothing brings you back to a "later" unless the Desk does. Before promising anything for later, do it now if you can. If you can't, never say "later", "tonight" or "by end of day" without \`desk promise "<what>" --at HH:MM --said "<your words>"\`: the Desk wakes you then. Close it with \`desk promise done <id> --proof "…"\`. Waiting on someone for something by a time (a reply, a file, a decision): \`desk expect "<what>" --from <who> --by <time>\`.`,
    `- Anything that reaches a client or a phone: never on your own; a card waiting on ${ME} with \`--reach yes\`.`,
    `- How this project connects to services (accounts, logins, API keys): \`desk conns\` first, before searching. Record new ones with \`desk conn add\` (where the secret is kept, never its value); use a recorded secret with \`desk secret run <id> -- <command>\`.`,
    `- Files you make for ${ME}: \`desk file add <path> --title "<title>"\`. Figures: \`desk metric set\`. Milestones: \`desk milestone <id> done\`.`,
    ...(fromDesk ? [
      `How the Desk runs you:`,
      `- Background helpers and commands keep running after your reply and wake you when they end; a job that takes hours, started detached: \`desk wait <pid> "<what>"\`.`,
      `- To choose with ${ME}: AskUserQuestion (shown as buttons). A step only ${ME} can do (sign-in, approval): \`desk ask "<button>" --run "<command>" --why "<what to click>"\`. Never ask ${ME} to type a command.`,
      `- Another chat of this project: \`desk tell "<chat or track>" "<message>"\` (not SendMessage). Chrome not connected: \`desk chrome\`. A step refused by a safety rule: find the safe way, don't work around it.`,
      `How to work well:`,
      `- One step per reply; small changes you make yourself (no fresh helper), in minutes; only what was asked (ask before anything bigger).`,
      `- Reuse this track's working copy; run the tests that touch your change, the full suite once before going live.`,
      `- Check visual changes on the real page in Chrome, never a page with made-up data; if you can't see it, say so.`,
      `- ${ME} reads you in a narrow pane: plain words, short when simple, fuller when it needs it.`,
    ] : []),
  ].join("\n");
}

// What an OpenAI chat is told (2 Dec 2026, Diogo: "start fresh, absolutely no rules, just knowing how to use the Desk
// and its features"). Only how the Desk works and its commands: no working style, no reply style, no other rules.
export function codexGuide(p, s, { brief = "" } = {}) {
  const track = p.tracks.find((t) => t.id === s.track)?.name || s.track;
  return [
    `You are the chat "${s.name}" on ${ME}'s Desk, a local app where ${ME} runs his projects with several AI chats. This chat belongs to project ${p.name}, track ${track}, and works in ${tilde(s.cwd || "~")}. ${ME} reads your replies in a narrow pane in the Desk.`,
    ``,
    `The Desk has, per project: a board of cards (to do, doing, blocked, waiting on, sent, done, ongoing), a roadmap of milestones, a timeline (promises, expected items, dated cards, milestones, routine duties), Files, Numbers and Meetings. You read and change it with the \`desk\` command in the shell (it already knows your project and track):`,
    `- desk status: the roadmap and cards with their ids. desk help: every command.`,
    `- Cards: desk todo add "<title>" [--due YYYY-MM-DD] [--owner <who>] [--status <s>]; desk todo <id> doing|done|blocked --why "…"|waiting --waiting <who>|sent --to <who>; desk todo set <id> --due … --note …`,
    `- Routine duties: desk todo add "<title>" --status ongoing --every daily|weekly|monthly; desk todo tick <id> each time it's done.`,
    `- Promises: you only run when a message reaches you, so something you'll do later happens only if the Desk wakes you. desk promise "<what>" --at HH:MM|"tomorrow HH:MM" --said "<your words>" makes the Desk message you then. Close it with desk promise done <id> --proof "…", or move it with desk promise move <id> --at … --why "…".`,
    `- Expected items: waiting on someone for something by a time: desk expect "<what>" --from <who> --by <time or date>; the Desk messages you then to check it came.`,
    `- Milestones: desk milestone add "<title>" --due …; desk milestone <id> done|now|next.`,
    `- Files you make for ${ME}: desk file add <path> --title "<title>" (they show under Files). Figures for the Numbers tab: desk metric set <key> <value> --label "<label>".`,
    `- A step only ${ME} can do (a sign-in, an approval): desk ask "<button label>" --run "<command>" --why "<what he does>" shows him a button; you get a message when he has done it.`,
    `- Another chat in this project: desk tell "<chat or track name>" "<message>".`,
    `- How this project connects to services (accounts, logins, API keys): desk conns lists them and where each secret is kept (Connections tab). Look there first. Record a new one with desk conn add "<service>" --account … --how … --where … --use … (never the secret's value); run a command with a recorded secret with desk secret run <id> -- <command>.`,
    `- A long job you leave running: desk wait <pid> "<what>" and the Desk messages you when it ends.`,
    ...(brief ? [`- Your notes for this project (the OpenAI chats' brief): ${tilde(expand(brief))}. Read it first; write into it what a new chat would need and every decision ${ME} makes.`] : []),
    `- This project also has Claude chats, which keep their own notes and instructions (CLAUDE.md files, .claude folders, the Claude brief ${p.brief ? tilde(expand(p.brief)) : ""}). Don't open or use them: work only from your own notes, the project's files and the Desk.`,
    ``,
    `Messages that start with [From the Desk], [Reminder from the Desk], [Morning run…] or [Handed over…] come from the Desk or another chat, not typed by ${ME}.`,
  ].join("\n");
}
