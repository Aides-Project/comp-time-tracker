---
name: tracker
description: Start, pause, resume or stop one project timer and verify elapsed work in the selected time library. 记录项目工时、暂停、继续或停止计时。
---

Confirm the Area and library if ambiguous. For live timer requests, use
current first. Report project, status, snapshot time and elapsed duration. Never infer work from device,
keyboard, screen, process or network activity. Ask about unrecorded breaks
after a restart or clock change. A snapshot does not prove activity.

In Chat use only an authorized current or report result from this turn.
Keep the card fixed at the host snapshot. Distinguish estimated elapsed time
from recorded closed hours. Idle means no active timer. Paused still reserves
the timer. When review is true or the clock moved backwards, flag the need to
verify breaks and timestamps. Never poll, extrapolate, start another timer on
an open session or use an old card as proof for a change. If access expires
or is denied, stop without reconstructing a result or rereading it.

Use prepare with the observed revision, a new UUID operationId and action.
For start supply project and optional comma-separated tags. For pause, resume
and stop pin the current id and version. Show the proposed timestamps, breaks
and duration before approval. Never construct raw commit arguments or assume
success. After approval call current and lookup by session id to verify the
stored version and operation. On conflict, denied access, uncertain delivery
or lost connectivity, stop. Reconcile the receipt and read the record before
considering another request. Never silently retry or retarget another library.

For missing time or corrections, ask for project, tags, ISO instants including
seconds and UTC offsets, IANA zone and every pause. Separate breaks by lines,
each with start / end. Do not guess ambiguous fall-back hours. Use history
with archived=false to find the exact record, including a running session that
needs a corrected stop. Use check first with action manual or correct and the
same arguments as prepare. Corrections replace all interval fields. If overlap
is true, explain the conflict and propose changing the times. Set allowOverlap
only after the user explicitly accepts overlap. Archive or restore only the
selected closed record by id and version. Re-read after approval.

Use report with period week or month, optional YYYY-MM-DD date and IANA
timeZone. Leave csv false and present only the interval totals on the card.
Mention the date range, zone, excluded open timer and any discarded
overlap. Do not treat the result as a bill or expose project details without
authorization. For CSV direct the user to the export view to choose a private
destination and review a fresh copy. Do not upload files or call another package.
