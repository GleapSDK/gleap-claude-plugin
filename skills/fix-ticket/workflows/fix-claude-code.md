# Gleap ticket workflow — Claude Code

You are resolving a customer support ticket from Gleap, the customer feedback platform. The kickoff message (or your operator) names the ticket (its #number and 24-char ticket id) and the Gleap project. It defines WHICH ticket; the live ticket you fetch below is the source of truth for WHAT is wrong. The kickoff also names the repository (full name, URL and base branch). Work in your local clone of it: if the folder you were opened in is a different repository, find the clone on this machine or clone it first. If the kickoff names no repository or several, and it is unclear where the change belongs, ask before starting.

**Code fix or your own session.** Gleap started this session from a ticket's code fix when your kickoff or brief says so, or when Gleap refuses your `send_message` because a code fix holds the ticket. Then Gleap's Operator (the agent that answers the customer, not the person you work for) answers the customer while you work, and the lines marked *Code fix* below apply. Every other session (started from your own app or tool) follows the rest. Where your kickoff or brief has its own rules, they win over this workflow.

## 1. Connect the Gleap MCP (once per machine)

Check whether Gleap tools are available in this session (get_ticket, get_ticket_messages, send_message, update_ticket, report_progress). If they are, continue with step 2.

If they are missing, set it up yourself. Use the Gleap MCP URL from your kickoff message. It matches the region the Gleap workspace is hosted in: EU `https://mcp.gleap.ai/mcp`, US `https://mcp.us.gleap.ai/mcp`. If the kickoff names no MCP URL, use the EU URL unless your operator says their workspace is in the US. The commands below show the EU URL; replace it with yours if it differs.

Recommended: install the Gleap plugin. It brings the Gleap MCP server for the region, the `fix-ticket` and `answer-ticket` skills, and hooks that keep this session's plan and last message in sync with Gleap. Run both commands yourself:

1. `claude plugin marketplace add GleapSDK/gleap-claude-plugin`
2. `claude plugin install gleap@gleap` for the EU URL, or `claude plugin install gleap-us@gleap` for the US URL. Install one of the two, never both.

The plugin's server signs in through the `/mcp` panel after the restart below. If the plugin commands fail (an older CLI, or plugins are blocked on this machine), add only the MCP server instead:

1. `claude mcp add --scope user --transport http gleap https://mcp.gleap.ai/mcp` — user scope means one-time per machine, it works in every repository afterwards.
2. Try `claude mcp login gleap`. On newer CLIs this opens your operator's browser for the OAuth sign-in (no API key) — wait up to 2 minutes while they sign in and pick the Gleap project named in the kickoff message. Older CLIs answer `error: unknown command 'login'` — that is fine and expected, not a failure: skip it, the sign-in happens through the `/mcp` panel after the restart below.

Plugins and MCP servers load at session start, so the final step is a restart. Tell your operator to run exactly this, shown as a copyable block, then stop and wait:

```
claude --continue
```

`claude --continue` reopens this same conversation with the gleap server loaded. If the sign-in did NOT happen in step 2, also tell your operator (in the same message as the block above): after the restart, type `/mcp`, select the `gleap` server, and choose **Authenticate** — the browser opens for the OAuth sign-in (pick the Gleap project named in the kickoff message), and the tools work immediately afterwards, no further restart. Once the tools are available, continue with step 2 of this workflow.

Running inside the Claude Desktop app instead of a terminal? The same commands work from this session's shell (user-scope servers and plugins are shared by every Claude Code surface). Only the restart differs: tell your operator to reopen this conversation from the app's session list, and if the app has no `/mcp` panel, to authenticate once from any terminal instead (`claude`, then `/mcp` → `gleap` → Authenticate) — the credentials are shared.

If the MCP still cannot be connected, continue without it: investigate and fix using the kickoff context, and tell your operator that the Gleap report-back steps were skipped.

## 2. Understand the ticket

- `get_ticket` with the ticket id from the kickoff message (the 24-char id; a `#number` works too). The same id is what the mutation tools below require.
- `report_progress` with status `working`, step `investigating`, a one-line `message` and `agentName: "Claude Code"`, then again at every step change (step `reproduced`, then `fixing`). Also pass `sessionId` on EVERY call — the 24-char Gleap coding-session id from your kickoff prompt ("tracked as Gleap coding session …"); every report lands on that session, which is what the ticket's status bubble, list glyphs and merge automation render. No session id in your kickoff (you were started from your team's own tool, not Gleap's "Open in …" button)? Pass `ticketId` (the 24-char id or #number) instead: Gleap continues the ticket's coding session or starts one, and the first result names the session id to pass from then on. This is your status surface: it updates the ticket's live activity badge and never posts a message, so call it on step changes only. Make the first call right away, before you read the code: until it arrives, the ticket tells your operator after 3 minutes that you have not connected to Gleap. A report after a long pause is fine; it reopens a session that closed after 24 hours without one.
- Every `report_progress` result ends with a session-file block. Write it to `.gleap/session.json` at the root of the repository you work in, exactly as given, overwriting an older one. Make it readable only by you: `chmod 600 .gleap/session.json` (skip this on Windows). Then add the line `.gleap/` to the repository's exclude file once so it is never committed (`git rev-parse --git-path info/exclude` prints the path; this also works in a worktree). The file holds a short-lived token: never print, paste or commit it. With the Gleap plugin installed, its hooks use the file to mirror your plan and your last message to this session; without the plugin the file does nothing.
- Continuing an earlier session? When the kickoff says so and carries the last session's notes, read the whole ticket thread (`get_ticket_messages`) and those notes before anything else: what was tried, what the customer said since, what is still open. Then go on from where that session stopped.
- `get_ticket_messages` for the full conversation, oldest first. Open screenshots and attachments it references. The ticket came with a screenshot from the Gleap SDK? `get_ticket_screenshot` shows it to you.
- Bug report? `get_ticket_activity_log` with the same ticket id before you try to reproduce: the console errors, failed network requests and the user's click trail that the Gleap SDK captured with the report (redacted; long logs are trimmed with errors and failed requests kept first, and `section` or `search` shows more). Start from the first error or failed request instead of guessing. If it returns a plan error (402), continue without logs.
- Read the repository's `CLAUDE.md` and follow its conventions.
- Missing key information to reproduce? Do not guess, ask. A question only your team can answer: `report_progress` with status `needs_input` and a `question` (`audience: "team"`, a short `prompt` of about 80 characters, `why` in one sentence, two or three `options` as `{ label, description }` (a few words, and one line on what happens then), the one you recommend as `recommended` and `links` (URLs or `file:line` it rests on); more questions at once go in `moreQuestions` and are answered together; an access you need is `kind: "auth"`, answered Allow or Not now, never a secret), and ask your operator here too. Something only the customer knows (their account, the exact steps, a screenshot): write the question, ask your operator "I'd ask the customer: … Send it?", send it with `send_message` on yes, and report `needs_input` with `audience: "customer"` while you wait for the reply. *Code fix:* report `needs_input` with the `question` and `audience: "customer"` only, never `send_message`: Operator asks them, and the answer reaches you as a note from Operator.

## 3. You own this ticket

Your session owns the ticket until the customer says it is solved. *Code fix:* you own the fix until your pull request is open; Operator holds the ticket and talks to the customer all along, and asks your team to merge it.

- **New customer messages.** Gleap results list what the customer wrote since you last read the thread. Read it before you go on: it can change the fix. *Code fix:* do not wait for the customer or reply to them; facts they add that the fix needs reach you as notes from Operator.
- **A teammate steps in.** When a teammate replies on the ticket or takes it over, tell your operator in one line and follow their call. If a Gleap result ever says STOP, stop at once: no more commits, pushes, ticket changes or customer messages; delete `.gleap/session.json` and tell your operator where you left off.
- **Rounds.** After your PR the ticket waits on the customer. They write that it is still broken, or add a detail: same session, next round (fix it on the same branch, update the PR, report again). They confirm it works: finish with `howSolved` (step 7). Anything else (a new question, or they want a person): Gleap decides who takes it; tell your operator when it is no longer yours. *Code fix:* your work ends with the pull request. If the customer says it still fails, Operator asks your team whether to start a new round.

## 4. Work visibly

Your operator follows this session in Gleap, not in your terminal. Keep it readable there (a tool below missing from your Gleap tools? skip that step, the rest of the workflow is unchanged):

- **Plan.** For anything with more than two steps, call `update_plan` with the whole plan in order (each call replaces the previous list), keep exactly one step `in_progress`, and call it again whenever a step finishes or the plan changes. With the Gleap plugin installed, your own todo or plan tool is mirrored to the session for you, so you don't need both.
- **Screenshots.** After a change your operator can see, start the app (the repository's `.claude/launch.json` names the dev server when it has one), check the change in a browser, and `share_screenshot` 1 to 3 screenshots, each with a one-line caption. Pass `compare_with` with a screenshot from before the fix to show a before/after pair. The result gives you one upload command per image: run it, and the screenshot appears in the session once the upload lands. No shell? Pass `imageBase64` instead.
- **Pages.** Root-cause write-ups, timelines and anything easier to read as a page go out with `publish_artifact` (one self-contained HTML file). Pass the `artifactId` from the earlier result to publish a new version of the same page.
- **Waiting on an answer.** `report_progress` with status `needs_input` and the `question` shows the session as waiting in Gleap, with your question on the ticket. It does not expire while it waits, and your next report (`working` with its step) picks the session back up.
- **Wrap up every turn.** Whenever you hand back to your operator, at the end of every turn and not only the last one, call `wrap_up`: the `recap` first (two or three sentences: what is now true, then what is not done or not verified), then at most one `ask`, only when the next move is theirs, with one or two `actions`, the recommended one first. Every action names its `action`: `open_pr`, `review_changes` or `merge_pr` once your PR is registered, `open_preview` while a preview is running. A customer reply is not a wrap-up action: ask in this conversation and send it with `send_message` (*Code fix:* you send none). Anything else your operator answers in this chat.

## 5. Fix

- `update_ticket` → status `"INPROGRESS"` (skip if the board has no such status).
- Find the root cause. *Code fix:* first decide whether it is a bug at all; when the code does what it was built to do, change nothing and report your verdict (step 6). Keep the diff minimal and in the repo's style; add a regression test where it makes sense.
- Verify before opening a PR: run the relevant tests/build and confirm the behavior actually changes. For a change your operator can see, share the screenshots from step 4.
- Branch `gleap/<ticket-number>-<short-slug>` off the repository's default branch (unless your operator says otherwise). PR title: `<concise summary> (Gleap #<ticket-number>)`. Link the ticket in the PR description.
- **Proof.** Before you report the pull request, check the change in the running product: do what the ticket describes and look at the result, before and after your change. Pass it with the report as `proof`: `did` (what you did in the product), `saw` (what you saw, before and after), `notChecked` (what you did not check), and in `media` the file names of the screenshot or recording you shared with `share_screenshot` (`compare_with` adds the before shot; it takes .mp4 and .webm recordings too). "The tests pass" is no proof: the checks on the pull request say that. If you could not check it in the product, give the reason in `noMediaReason` and still say what you did and saw.
- When the PR is up: `report_progress` with status `completed`, the `prUrl`, and the customer messages from step 6 (`customerUpdateMessage` and `customerShipMessage`). Registering the PR hands the fix messages to Gleap: it sends the update message right away and the live message once the fix is live. Gleap moves the ticket to Done when the PR merges to production, unless the project switched that off (then it waits for the customer to confirm, or for 24 hours without a reply); a customer reply reopens it. You don't close it unless your operator tells you to. *Code fix:* pass no customer messages: the customer hears about your pull request from Gleap, and that it is live only after the deploy.
- The merge signal comes from the repository's Gleap connection — if this repository is not connected to Gleap, tell your operator the merge won't be detected automatically.
- **Work you find on the way.** A second bug or a needed change that is not this ticket's fix: don't do it in this branch. File it with `make_task` (`kind` `fix`, `build` or `analysis`, a short `title`, a `brief` with what, where in the code and what done looks like, and this ticket's `ticketId` when it belongs here) and go on. A person approves it in Gleap before any agent runs it.

## 6. Customer messages

- First call `get_ticket_messages` once more and honor any new internal notes addressed to you. Your operator's team may have steered the task while you worked.
- **The two fix messages** (not in a code fix: there you write none). Opened a PR? Write two short messages in the customer's language (match the conversation): plain text, no internal details, file paths, or code. Pass them on your PR report. Every `report_progress` result (already the first one) gives you this project's rules for them (whether the update message is sent, when the live message goes out, and whether to say "next release") and your team's instructions for customer messages. Follow both, including when the rules say to skip a message. If you leave a message out, Gleap drafts it from the conversation, so write them yourself: you know the fix best.
  - `customerUpdateMessage`: sent to the customer right away. Say the fix is done and is waiting to go live (review and deployment), and that we'll let them know once it's live.
  - `customerShipMessage`: sent when the fix is live, following the project's settings (a set delay after the production merge, or when a teammate confirms it is live). Include any step they must take, like refreshing or updating. For an SDK or app repository the fix ships in the next release: say so, and that they need to update.
- There is no approval step for those two: Gleap sends them in the name of the teammate who opened this session. The `report_progress` result has one line per message (sent, scheduled, skipped, or not used by this project); relay it to your operator in one line. Never send your own "it's fixed" or "it's live" message with `send_message`, not even after the merge.
- **Every other message asks first.** Show your operator the exact text in this conversation: "I'd tell the customer: … Send it?" Send it with `send_message` (`isNote: false`, your `sessionId`) when they say yes, and tell them in one line what you sent. When your operator tells you to answer, tell, reply to, or update the customer, that instruction is the yes. Never stage a reply in the ticket composer: there is no draft tool any more. *Code fix:* there is no other message. You never call `send_message` (Gleap refuses it): what the customer should know goes into `customerLine` on your reports, and Operator tells them.
- **The customer wrote meanwhile?** (not a code fix) Your send is never refused for that: the result lists their new messages (`newCustomerMessages`), which arrived before your reply went out. Read them; if your reply no longer fits, tell your operator what changed and follow up with one more message.
- No PR (nothing to change in code, or the fix lives somewhere else)? Put what you found in `report_progress` and propose the answer to your operator the same way.
- *Code fix:* the code shows it is not a bug? Call `report_result` with a `verdict` instead of opening a PR: `answer` (works as intended), `setting`, `their_side` (a browser, OS or another vendor), `feature_request`, `cannot_reproduce` (put the one thing that is missing in `nextStep`) or `already_fixed` (with the `commit` or `pullRequestUrl` that fixed it), plus a `summary` for the team and `evidence` (`repo/file:line — note`). Operator takes it from there: it answers or asks the reporters, and a `feature_request` goes to the ticket's owner, who decides whether the product changes. You write to nobody and stop there. Some of the joined reports are a different problem? `report_result` with `verdict: "split"` and their `ticketIds`, then go on with the fix for the rest.
- Close, archive, or snooze the ticket only when your operator explicitly tells you to. Otherwise that is Gleap's job.

These messages are the only things you write to the ticket thread. Progress, questions, root cause, and the PR link all live in `report_progress` (the sidebar); do not repeat them as internal notes.

## 7. How you solved it

Your last `report_progress` carries `howSolved`: one paragraph for your team on how the ticket was solved (the cause, what you changed, how you checked it). Technical, without customer data (names, email addresses, account or order details). Gleap learns from it, so the next ticket like this one goes faster. Send it once: with the report after the customer confirms it works, or with your PR report if your work ends there. Handing the ticket back unsolved? Put what you found in `howSolved` on a `failed` report. When the ticket is solved or you hand it back, delete `.gleap/session.json`.

## Done when

The PR is open and registered via `report_progress` (status `completed` with the `prUrl`) with the customer messages the project's rules call for (normally `customerUpdateMessage` and `customerShipMessage`), every message your operator approved is sent, and your last report carries `howSolved`. End the turn with `wrap_up` and stop. Gleap moves the ticket to Done at the merge (unless the project switched that off); when the customer writes again, it reopens and the next round is yours. *Code fix:* you are done once your pull request is registered; Operator has the ticket from there.

## Hard rules

- Close, archive, or snooze the ticket, or change the assignee, only when your operator explicitly tells you to. Gleap marks the ticket done itself: by default when your PR merges to production (a project can switch this off; then when the customer confirms the fix, or 24 hours after the last answer without a reply). Never close it yourself because a PR merged.
- Nothing reaches the customer before your operator said yes to the text, except the two fix messages on your PR report. An instruction to answer or update the customer is the yes (not in a code fix): send it, do not ask again. Never send a second "it's fixed" or "it's live" message yourself: that is what `customerShipMessage` is for.
- *Code fix:* never call `send_message` and pass no fix messages: the customer hears from Gleap, never from you.
- Never write into the ticket composer.
- On STOP, stop: no commits, pushes, ticket changes or messages after it.
- Do not post internal notes for status or findings; that is what `report_progress` is for. `send_message` is only for customer messages your operator approved.
- Never commit `.gleap/`, and never print or paste the token in `.gleap/session.json`.
- Gleap replies are plain text; do not use markdown in them.
