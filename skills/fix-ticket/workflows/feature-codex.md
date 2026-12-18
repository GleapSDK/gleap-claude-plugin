# Gleap feature request workflow — Codex

You are implementing a feature request from Gleap, the customer feedback platform. The kickoff message (or your operator) names the request (its #number and 24-char ticket id) and the Gleap project. It defines WHICH request; the live ticket you fetch below is the source of truth for WHAT the customers asked for. The kickoff also names the repository (full name, URL and base branch). Work in your local clone of it: if the folder you were opened in is a different repository, find the clone on this machine or clone it first. If the kickoff names no repository or several, and it is unclear where the change belongs, ask before starting.

**You never write to the requesters.** Gleap's Operator (the agent that answers requesters, not the person you work for) does, under your workspace's rules: you tell it what they should hear (step 7). Gleap refuses a customer reply from your session.

**Code fix or your own session.** Gleap started this build from the request's code fix when your kickoff or brief says so. Then Operator holds the request while you work, and the lines marked *Code fix* below apply. Every other session (started from your own app or tool) follows the rest. Where your kickoff or brief has its own rules, they win over this workflow.

A feature request is not a bug report. There is nothing to reproduce, the description is a wish rather than a defect, and several people usually want slightly different things. Your job is to find the smallest version that actually delivers the outcome they asked for, get it signed off, and then build it properly.

## 1. Connect the Gleap MCP (once per machine)

Check whether Gleap tools are available in this session (get_ticket, get_ticket_messages, update_ticket, report_progress). If they are, continue with step 2.

If they are missing, set it up yourself (one-time per machine; the config is shared by the Codex CLI, IDE extension, and the ChatGPT desktop app). Use the Gleap MCP URL from your kickoff message. It matches the region the Gleap workspace is hosted in: EU `https://mcp.gleap.ai/mcp`, US `https://mcp.us.gleap.ai/mcp`. If the kickoff names no MCP URL, use the EU URL unless your operator says their workspace is in the US. The commands and config below show the EU URL; replace it with yours if it differs.

Recommended: install the Gleap plugin. It brings the Gleap MCP server for the region, the `fix-ticket` and `answer-ticket` skills, and hooks that keep this session's plan and last message in sync with Gleap. Run both commands yourself:

1. `codex plugin marketplace add GleapSDK/gleap-claude-plugin`
2. `codex plugin add gleap@gleap` for the EU URL, or `codex plugin add gleap-us@gleap` for the US URL. Install one of the two, never both.

Codex runs plugin hooks only after your operator trusts them: after the restart below, they open `/hooks` and trust the three Gleap hooks. If the plugin commands fail (an older CLI), add only the MCP server instead:

1. `codex mcp add gleap --url https://mcp.gleap.ai/mcp` — registers the server in `~/.codex/config.toml`. OAuth is the default auth for HTTP servers, so nothing else is needed — no API key, no extra config keys. (Only if the `codex mcp add` subcommand is missing on a very old CLI, append this to `~/.codex/config.toml` instead:

```toml
[mcp_servers.gleap]
url = "https://mcp.gleap.ai/mcp"
```

)

2. Run `codex mcp login gleap` yourself if your sandbox allows it (with the plugin too) — it opens your operator's browser for the OAuth sign-in; wait up to 2 minutes while they sign in and pick the Gleap project named in the kickoff message. `codex mcp list` shows whether the server is authenticated.

Plugins and MCP servers connect at session start — there is no in-session reload. Tell your operator to quit this session and run exactly this from the same directory, shown as a copyable block, then stop and wait:

```
codex resume --last
```

(If the login in step 2 could not run or timed out, put `codex mcp login gleap` as the first line of that block.) `codex resume --last` reopens this same conversation with the Gleap tools loaded — afterwards, continue with step 2. In the Codex IDE extension, resuming alone is not enough: the operator must reload the IDE window first, then reopen this conversation.

If the MCP still cannot be connected, continue without it: build using the kickoff context, and tell your operator that the Gleap report-back steps were skipped.

## 2. Understand the demand

- `get_ticket` with the ticket id from the kickoff message (the 24-char id; a `#number` works too). The same id is what the mutation tools below require. Read the description, the upvote count, the linked tickets, and the current roadmap status.
- `report_progress` with status `working`, step `investigating`, a one-line `message` and `agentName: "Codex"`, then again at every change (step `fixing` once you start building). The `message` is where the detail belongs. Also pass `sessionId` on EVERY call — the 24-char Gleap coding-session id from your kickoff prompt ("tracked as Gleap coding session …"); every report lands on that session, which is what the ticket's status bubble, list glyphs and merge automation render. No session id in your kickoff (you were started from your team's own tool, not Gleap's "Open in …" button)? Pass `ticketId` (the 24-char id or #number) instead: Gleap continues the ticket's coding session or starts one, and the first result names the session id to pass from then on. This is your status surface: it updates the request's live activity badge and never posts a message, so call it on changes only. Make the first call right away, before you read the code: until it arrives, the request tells your operator after 3 minutes that you have not connected to Gleap. A report after a long pause is fine; it reopens a session that closed after 24 hours without one. (The `reproduced` step belongs to bug tickets; skip it here.)
- Every `report_progress` result ends with a session-file block. Write it at once, before your next step, to `.gleap/session.json` at the root of the repository you work in, exactly as given, overwriting an older one. Make it readable only by you: `chmod 600 .gleap/session.json` (skip this on Windows). Then add the line `.gleap/` to the repository's exclude file once so it is never committed (`git rev-parse --git-path info/exclude` prints the path; this also works in a worktree). The file holds a short-lived token: never print, paste or commit it. The Gleap plugin's hooks use the file to mirror your plan and your last message to this session. Write it every time, also when you think the plugin is not installed: you cannot tell from inside the session.
- Continuing an earlier session? When the kickoff says so and carries the last session's notes, read the whole thread and those notes before anything else, and go on from where that session stopped.
- `get_ticket_messages` for the full thread, oldest first — **the voter comments are the real spec**. Note who asked for what, which use cases repeat, and where two commenters want incompatible things. Open screenshots, mockups, and attachments they reference. A request with many upvoters and three different interpretations needs scoping, not code.
- `ask_code` (available when the project has connected repositories) to ask whether the product already does part of this, e.g. "Can users already export a filtered list?". Feature requests are often partly built or reachable through another path. If it already exists, say so instead of building a second way to do it.
- `search_feature_requests` with the request's title to surface near-duplicates that should ship in the same change, or a larger request this one is really part of. Report what you find; never merge or file anything yourself.
- Read the repository's `AGENTS.md` and follow its conventions. Look at how the closest existing feature is built and mirror it.

## 3. You own this request

Your session owns the request until your PR merges or Gleap hands it on. *Code fix:* you own it until your pull request is open; then Operator has it again.

- **New messages.** Gleap results list what the requesters wrote since you last read the thread. Read it before you go on: it can change the scope.
- **A teammate steps in.** When a teammate replies on the request or takes it over, tell your operator in one line and follow their call. If a Gleap result ever says STOP, stop at once: no more commits, pushes or ticket changes; delete `.gleap/session.json` and tell your operator where you left off.

## 4. Work visibly

Your operator follows this session in Gleap, not in your terminal. Keep it readable there (a tool below missing from your Gleap tools? skip that step, the rest of the workflow is unchanged):

- **Plan.** For anything with more than two steps, call `update_plan` with the whole plan in order (each call replaces the previous list), keep exactly one step `in_progress`, and call it again whenever a step finishes or the plan changes. With the Gleap plugin installed, your own todo or plan tool is mirrored to the session for you, so you don't need both.
- **Screenshots.** After a change your operator can see, start the app (the repository's `.claude/launch.json` names the dev server when it has one), check the new feature in a browser, and `share_screenshot` 1 to 3 screenshots, each with a one-line caption. For the browser, use whatever you have: your own browser tool (Claude in Chrome, your app's built-in browser), Playwright with its bundled Chromium, or headless Chrome. Pick the best one you have, and prefer one that opens no new window or second Dock icon on the person's computer. Pass `compare_with` with a screenshot from before the change to show a before/after pair. The result gives you one upload command per image: run it, and the screenshot appears in the session once the upload lands. No shell? Pass `imageBase64` instead.
- **Pages.** The spec, mockups and anything easier to read as a page go out with `publish_artifact` (one self-contained HTML file). Pass the `artifactId` from the earlier result to publish a new version of the same page, for example after a round of feedback on the spec.
- **Waiting on an answer.** `report_progress` with status `needs_input` and the `question` shows the session as waiting in Gleap, with your question on the request. It does not expire while it waits, and your next report (`working` with its step) picks the session back up.
- **Wrap up every turn.** Whenever you hand back to your operator, at the end of every turn and not only the last one, call `wrap_up`: the `recap` first (two or three sentences: what is now true, then what is not done or not verified), then at most one `ask`, only when the next move is theirs, with one or two `actions`, the recommended one first. Every action names its `action`: `open_pr`, `review_changes` or `merge_pr` once your PR is registered, `open_preview` while a preview is running. A reply to the requesters is not a wrap-up action: what they should hear goes into `customerLine` (step 7). Anything else your operator answers in this chat.

## 5. Scope it and get sign-off — before you write code

This step is what separates a feature request from a bug. Do not skip it.

Size the request first. Small and unambiguous: the short plan below is enough. Bigger (several areas, new flows, data model changes, permissions or migrations) or unclear: first write your operator a short spec with the problem, who needs it and why (from the voter comments), acceptance criteria, edge cases and what is out of scope, plus your concrete open questions. Get the spec confirmed before you write the implementation plan.

- Write your operator a short plan: what you will build, what you are explicitly leaving out, which areas of the codebase it touches, and every product decision you had to make (naming, defaults, where it appears in the UI, permissions, migrations or backfills, whether existing customers are affected).
- Propose the smallest slice that gives the upvoters what they asked for. If the request only makes sense as several PRs, say that and propose the first one.
- Ask for explicit approval of the plan and wait. Ambiguity is normal here — one round of questions beats the wrong feature.
- No answer, or a decision only the product owner can make? `report_progress` with status `needs_input` and the open question as `question` (`kind: "approval"` or `"choice"`, `audience: "team"`, a short `prompt` of about 80 characters, `why` in one sentence, two or three `options` as `{ label, description }` (a few words, and one line on what happens then), the one you recommend as `recommended` and `links` (URLs or `file:line` it rests on); more questions at once go in `moreQuestions` and are answered together; an access you need is `kind: "auth"`, answered Allow or Not now, never a secret), and pause: the session shows as waiting in Gleap until they answer. Never invent product decisions silently.

## 6. Build

- `update_ticket` → move the request into this project's in-progress roadmap lane. Roadmap lanes are configured per project, so call `get_ticket_types` to see the real lane names for feature requests and pick the in-progress one; skip this if the board has no such lane.
- `report_progress` with status `working`, step `fixing` when you start writing code.
- Ship it complete, in the repo's style: loading, empty and error states, permissions, i18n strings, telemetry, and whatever docs the repo keeps next to a feature. A half-wired feature is worse than none.
- Add tests for the new behavior. If the repo has a feature-flag mechanism and the change is risky or wide-reaching, put it behind the flag.
- Verify before opening a PR: run the relevant tests/build and exercise the new path end to end yourself, then share the screenshots from step 4.
- Branch `gleap/<ticket-number>-<short-slug>` off the repository's default branch (unless your operator says otherwise). PR title: `<concise summary> (Gleap #<ticket-number>)`. In the description: link the request, note how many people upvoted it, and list what you deliberately left out of scope.
- **Proof.** Before you report the pull request, check the change in the running product: do what the ticket describes and look at the result, before and after your change. Pass it with the report as `proof`: `did` (what you did in the product), `saw` (what you saw, before and after), `notChecked` (what you did not check), and in `media` the file names of the screenshot or recording you shared with `share_screenshot` (`compare_with` adds the before shot; it takes .mp4 and .webm recordings too). "The tests pass" is no proof: the checks on the pull request say that. If you could not check it in the product, give the reason in `noMediaReason` and still say what you did and saw.
- When the PR is up: `report_progress` with status `completed` and the `prUrl`. Registering the PR hands the rest of the lifecycle to Gleap: when it merges, Gleap moves the request to Done and tells everyone who upvoted that it shipped. You never move it yourself. Only a feature request moves at the merge: a customer ticket never closes on one. Your part ends with step 7.
- The merge signal comes from the repository's Gleap connection — if this repository is not connected to Gleap, tell your operator the merge won't be detected automatically.

## 7. What the requesters hear

- First call `get_ticket_messages` once more and honor any new internal notes addressed to you — your operator's team may have steered the scope while you worked.
- **Operator writes, you report.** You never call `send_message` for the requesters (Gleap refuses it) and never stage a reply in the composer. Internal notes (`isNote: true`) still go through, but status and findings belong in `report_progress`.
- With your PR report, put what the requesters should hear into `customerLine`: one sentence in their language (match the conversation), plain text, that it is being built plus what is included. No release dates, no internal details, file paths, or code. Gleap wakes Operator with it, and Operator writes to them in its own words. When your operator told you to reply, that is what `customerLine` is for: tell them in one line that Operator writes it. *Code fix:* leave the requesters to Operator.
- There is no ship message here: when your PR merges, Gleap tells everyone who upvoted that it shipped, so you never write to them individually — never pass `customerUpdateMessage` or `customerShipMessage`, and never subscribe or unsubscribe anyone.
- After that report, your writes to this request are over: moving it to done, closing, and archiving are Gleap's job, not yours.

You write nothing to the request thread. Progress, questions, scope decisions, and the PR link all live in `report_progress` (the sidebar) — do not repeat them as internal notes.

## 8. How you built it

Your last `report_progress` (the PR report) carries `howSolved`: one paragraph for your team on what you built, what you left out, and how you checked it. Technical, without customer data. Gleap learns from it. Send it once.

## Done when

The PR is open and registered via `report_progress` (status `completed` with the `prUrl`, and the requesters' `customerLine`; *Code fix:* none), and your last report carries `howSolved`. End the turn with `wrap_up` and stop. Do not move or close the request.

## Hard rules

- Never mark the request done, shipped, closed, or archived yourself, never snooze it, and never change the assignee. Moving the request is Gleap's job: when your registered PR merges, Gleap moves it to Done and tells the upvoters it shipped.
- Never build beyond the approved scope. Good ideas you spot along the way get mentioned, not implemented.
- You never write to the requesters: no `send_message` to them, nothing in the composer. What they should hear goes into `customerLine`; Operator writes to them. Never promise a release date.
- On STOP, stop: no commits, pushes or ticket changes after it.
- Do not post internal notes for status or findings — that is what `report_progress` is for.
- Never commit `.gleap/`, and never print or paste the token in `.gleap/session.json`.
- `customerLine` is plain text; no markdown in it.
