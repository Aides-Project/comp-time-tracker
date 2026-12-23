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

## Corrections, reporting and export

Supply explicit instants such as `2026-11-01T01:30:00-04:00`. For each break
use one line with start, slash and end. All stored instants are UTC. The
session zone records context, while the report zone determines day boundaries.
Correcting an entry replaces its start, end, project, tags and breaks. Use this
to reconcile an incorrect clock after checking actual times. Archive and restore
preserve closed records. When work intersects another interval review the
conflict first, including before restoring. Fees are never inferred.

Reports cover closed, unarchived sessions in a Monday–Sunday week or calendar
month. Pauses are excluded. Overlap goes to the earlier working segment, with
session ID as tie-breaker. CSV rows contain date, zone, project, tags, seconds
and duration. Sum seconds for the total. A leading apostrophe protects formula
prefixes. Export needs a separate output-only folder grant. Inspect the report,
stage a CSV with the data processor, approve creating a new file and compare
the returned digest. If unavailable use the raw dataset backup. Never
overwrite, retry an uncertain write, or treat a failed export as a saved copy.

For the offline QuickJS runtime, `python3 tools/zones.py` embeds IANA transition
data from a reviewed macOS tzdata installation. Test with the committed table.
Refresh when rules change. Use report periods in 2001–2039. The table includes
2000 and 2040 for boundary handling. Each session supports 100 breaks and 256
events. Split long sessions before reaching these limits. The report scans up
to 600 overlapping records including adjacent days and exports up to 100,000
characters. Choose a shorter period for dense libraries. No truncated total is
returned on overflow.
