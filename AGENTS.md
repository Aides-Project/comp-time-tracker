# Developing Time Tracker

Read the manifest, connector, Skill, README, changelog and tests first. Use the
pinned components specifications/v1, SDK and schemas. Require Aides 0.8.6+ with chatSummary v1 and widgetPresentation v1.
Keep the three widget sizes on a single local timer. Use static bilingual
samples only in the gallery. Keep live reads separate from previews.
Keep Chat summaries read-only on tracker. Use only the current snapshot and
closed totals. Keep CSV, record IDs, tags and approval inputs off cards.
Keep the four references in check.yml, release.yml and showcase.yml on one verified full commit. Run the README checks from a
clean checkout with synthetic inputs. Never publish or access personal data
during tests.

Keep all clock math in the reviewed script. Use only the host clock for live
transitions and explicitly supplied instants for manual entries. Preserve
dataset revision, session version, the unique slot and operation IDs. Require
readback after commit. Test stale grants, stale records, interrupted delivery,
clock changes and restart. Never monitor the user or infer unrecorded work.

Keep permissions minimal. No package script may write, call another package
or perform I/O. Use a disposable host to verify the ZIP, binding, revocation,
removal and retention. Back up and validate a separate copy before changing
the schema. Document rollback. Keep development assets outside component/.
Production installation always goes through the official signed catalog.

Use presentation 4. Keep English complete and zh-Hans aligned in component/locales.
Exercise all views and the widget with test/preview.json in empty, normal,
error and denied states. Confirm input changes invalidate approvals. File and
format host v1 operations are exclusive to the export view. Never add a
runtime script dependency, file path, account or arbitrary command.

For 1.2 use service v1 with ecosystemServices v2 and the CLI from the pinned checkout.
Maintain the original tracker schema, local widget and closed report rules.
The optional toggl connector supports explicit native actions. Only summary
is available to the local model. Never join remote and local totals. Keep
approval pins, credentials, network access and readback in the trusted host.
Run test/fixtures/contracts-toggl.json and the two-archive upgrade test.
