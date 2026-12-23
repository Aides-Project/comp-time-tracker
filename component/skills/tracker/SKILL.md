---
name: tracker
description: Start, pause, resume or stop one project timer and verify elapsed work in the selected time library. 记录项目工时、暂停、继续或停止计时。
---

Confirm the Area and library if ambiguous. Use current first. Report project,
status, snapshot time and elapsed duration. Never infer work from device,
keyboard, screen, process or network activity. Ask about unrecorded breaks
after a restart or clock change. A snapshot does not prove activity.

Use prepare with the observed revision, a new UUID operationId and action.
For start supply project and optional comma-separated tags. For pause, resume
and stop pin the current id and version. Show the proposed timestamps, breaks
and duration before approval. Never construct raw commit arguments or assume
success. After approval call current and lookup by session id to verify the
stored version and operation. On conflict, denied access, uncertain delivery
or lost connectivity, stop. Reconcile the receipt and read the record before
considering another request. Never silently retry or retarget another library.
