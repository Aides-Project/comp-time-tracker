# Time Tracker

Time one project per selected Area library in Aides 0.8.0 or later. Enable
Time Tracker in the Area, create or select a dedicated time library and
bind the tracker connector and Skill to it. Grant scoped dataset reads,
review and commit only as needed. No account, network, screen observation,
input monitoring or background writer is needed.

Ask “Start timing Sketch, tagged client” and review the snapshot. Pause for
breaks, resume or stop, then read the session back. Always check time after
sleep or a clock change. No activity is inferred. Elapsed time is a snapshot
of host elapsed seconds less breaks. The preview time becomes the recorded
instant upon approval. Discard stale previews and prepare again. Reconcile
uncertain receipts by ID before trying again. A conflict needs a fresh read.
Revoking access or disabling the Area blocks further actions. A running record
remains open. Stop it before disconnecting if appropriate.

## Storage and recovery

Dataset tracker v1 holds project, tags, UTC instants, starting zone, intervals,
operation IDs and versions. Only the unique active slot denotes an open timer.
A paused timer still owns it. Writes require the current revision and edits also
require an observed record version. Uninstalling retains the dataset. Use
Aides data management to export a private JSON backup or inspect the raw CSV.
Restore into a separate library before replacing any binding. This first
schema has no older release to migrate. For future upgrades back up and test
a separate copy, check IDs, versions, unique active slot and durations and
keep the old library for rollback. Never write newer data using an older schema.

## Verify

Use Node.js 24.12+ and set AIDES_COMPONENT_CLI to the absolute path of a
compatible components checkout's cli/index.mts. See [AGENTS.md](AGENTS.md).

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Install test archives only in an isolated debug workspace. Production requires
the signed official catalog. Keep both workflow pins synchronized. Publishing
requires separate approval.
