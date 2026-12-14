---
name: fix-ticket
description: Fix a Gleap ticket end to end as a tracked Gleap coding session that owns the ticket until the customer says it is solved, with the plan, screenshots, PR, customer messages and a closing wrap-up visible in Gleap. Use when asked to fix, resolve, implement or work on a Gleap ticket or feature request, or when a Gleap kickoff prompt hands you a ticket to fix.
---

# Fix a Gleap ticket

The ticket is the one your operator named: a `#number`, a 24-char ticket id, or a Gleap dashboard link (the id is the 24-char segment in it). A kickoff prompt from Gleap's "Open in …" button also names the coding session ("It is Gleap coding session …"). If you can't tell which ticket is meant, ask before you start.

No ticket named, and your operator asks you to pick up work from Gleap? Call `list_tasks`, take the first task you can do here with `take_task` (its `id`, and `harness` `claude` or `codex`), and treat its result as your kickoff: it names your coding session and carries the brief, so skip `get_session_brief` and go on with the `report_progress` call in step 1, passing that `sessionId`.

You own this ticket until the customer says it is solved. Keep working it through the customer's replies. A code fix Gleap started (your kickoff or brief says Gleap's Operator answers the customer, or Gleap refuses your `send_message` for that reason) is different: it owns only the fix, until its pull request is open, and never writes to the customer: Operator holds the ticket and talks to the customer. It first decides whether the report is a bug at all; when the code works as built, it reports its verdict with `report_result` and changes nothing, and whether the product changes is the ticket owner's call. You work for the person who runs you: when a teammate replies on the ticket or takes it over, tell your operator in one line and follow their call.

## 1. Get the brief, report in and save the session file

If the kickoff names a Gleap coding session, call `get_session_brief` with that `sessionId` first: its result is your kickoff (ticket, rules, findings, repository). Follow it. Then make the `report_progress` call, before you read code. A kickoff without a session id starts with that call:

- `report_progress` with status `working`, step `investigating`, a one-line message, `agentName` (`"Claude Code"` or `"Codex"`), and the `sessionId` from the kickoff. No session id? Pass `ticketId` (24-char id or `#number`) instead. The result names the session id; pass it on every later Gleap call that takes one, `send_message` included.
- The result also ends with a session-file block. Write it to `.gleap/session.json` at the root of the repository you work in, exactly as given, overwriting any older file. Make it readable only by you: run `chmod 600 .gleap/session.json` right after writing it (skip this on Windows). Then make sure git ignores it: `p="$(git rev-parse --git-path info/exclude)"; mkdir -p "$(dirname "$p")"; grep -qxF '.gleap/' "$p" 2>/dev/null || echo '.gleap/' >> "$p"`. The file holds a short-lived token: never commit it, print it, or paste it anywhere else.

The plugin reads that file. Its hooks show your plan in Gleap and, if a turn ends without a wrap-up, your last message as its recap. When Claude Code starts in this repository, the Gleap tools also tell Gleap which session they work for. Without the file nothing of this happens.

## 2. Continuing an earlier session

If the kickoff says you continue an earlier session ("Continue in Claude Code"), read two things first, before you change anything: the whole ticket thread (`get_ticket_messages`) and the last session's notes in the kickoff. The customer may have written since. Then go on from where that session stopped. Use the session id this kickoff gives you, not the earlier session's.

## 3. Load the workflow

Call `get_ticket` once to see the ticket type, then read the workflow in this skill's `workflows/` folder that matches it and the app you run in:

- a feature request: `workflows/feature-claude-code.md` in Claude Code, `workflows/feature-codex.md` in Codex,
- everything else (bug reports, requested changes): `workflows/fix-claude-code.md` in Claude Code, `workflows/fix-codex.md` in Codex.

Work by it for the rest of the session: it carries the steps and the rules for customer messages, branches and PRs.

## 4. The rules in short

- **Ask before the customer hears anything.** Show your operator the exact text in this conversation: "I'd tell the customer: … Send it?" Send it with `send_message` (`isNote: false`, your `sessionId`) when they say yes. When they told you to answer, tell or update the customer, that is the yes. Never stage a reply in the ticket composer. A code fix never sends: no `send_message` (Gleap refuses it); what the customer should know goes into `customerLine` on your reports.
- **The customer wrote meanwhile.** Not in a code fix, a send from your session is never refused for that: when its result lists `newCustomerMessages`, they arrived before your reply went out. Read them; if your reply no longer fits, tell your operator and follow up with one more message.
- **New customer messages** listed in any Gleap result: read them before you go on.
- **Report every step** with `report_progress`: status `working` with step `investigating`, `reproduced` or `fixing`. A question for your team (a product decision, an access you need): status `needs_input` with a short question (about 80 characters), `why` in one sentence, its `options` each with one line on what it does, the `recommended` one and `links` (more questions at once in `moreQuestions`); an access is answered Allow or Not now, never with a secret, and ask your operator here too. You cannot fix it: status `failed` with the reason.
- **STOP** in a Gleap result (only a session Gleap started on its own gets one): stop at once. No more commits, pushes, ticket changes or customer messages. Delete `.gleap/session.json` and tell your operator in one line where you left off.
- **The PR** goes in with `report_progress` status `completed`, the `prUrl`, your `proof` and the two fix messages (the workflow says how; a code fix passes none). Gleap moves the ticket to Done when the PR merges to production, unless the project switched that off (then the customer confirms it, or Gleap marks it done 24 hours after the last answer); a customer reply reopens it. A feature request moves to Done at the merge.
- **End with how you solved it.** Your last report carries `howSolved`: one paragraph on the cause, what you changed and how you checked it, with no customer data. That is the report when the customer confirms it works, or your PR report if your work ends there. When the ticket is solved or you hand it back, delete `.gleap/session.json`.
- **Work visibly.** Keep a plan for anything with more than two steps (your todo tool, or `update_plan` with exactly one step `in_progress`). After a change your operator can see, `share_screenshot` 1 to 3 shots with a one-line caption. Reports and mockups go out with `publish_artifact`. End every turn with `wrap_up`: the recap first, then at most one question with one or two actions, the recommended one first.

## Never

- Close, archive or snooze the ticket, or change its assignee, unless your operator tells you to.
- Write into the ticket composer. Ask your operator here, then send (a code fix never sends).
- Post status or findings as internal notes. They belong in `report_progress`.
- Commit `.gleap/`.
