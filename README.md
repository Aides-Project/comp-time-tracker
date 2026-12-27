# Time Tracker

[简体中文](README.zh-Hans.md)

## Overview

Use Time Tracker in Aides to log project hours, record breaks and check how
much time you spent on each project. Everyone using the same time library
shares one local timer. Pausing it keeps the timer reserved for that project.
You can connect a separate Toggl Track project without importing remote records.

## Features

- Start, pause, resume and stop a tagged session in the **Time Tracker** view
  or with the **Track time** Skill. The read-only **Current timer** widget
  opens the view and can refresh its snapshot once a minute while visible.
  Choose small, medium (default) or large in **Edit widgets**. The gallery
  shows a fixed example without reading your library or contacting Toggl.
- Add past work, correct a session or archive and restore closed sessions.
  Refresh **History** to apply the archive and paging filters.
- Review daily totals by project and tags for a Monday–Sunday week or a
  calendar month. Reports include closed, unarchived sessions and exclude
  breaks. They count overlapping time once, giving priority to the earlier
  working segment and breaking ties by session ID.
- Check the timer snapshot or recorded hours for a week or month in Chat.
  Open **Time Tracker** to review the underlying records.
- Save a report as a new CSV file in **Export hours**. Reports measure time
  only. You decide what to bill.

- In **Toggl Track**, refresh your current timer, start or stop a segment,
  add past work, change a description, tags or a closed interval, check history
  and export closed rows. **Summarize Toggl hours** supports an approved local
  model. The widget stays local and never polls the network.

## Getting started

1. Install Time Tracker from the official signed catalog in Aides. Enable it
   in an Area and create or choose a dedicated time library.
2. Connect **Time Tracker** to that library. Use the same connector for the
   timer view, the Skill and any widget you add.
3. Open **Start timer**, enter a project and optionally add comma-separated
   tags. Review the proposed time and choose **Submit for approval**.
4. Refresh before each change. Pause for breaks, resume and then stop.
   Open **History** and choose **Verify stored record** to check the result.

The host samples its clock when you preview a live change. Approval records
that instant. Discard stale previews and start again. Elapsed time is a
snapshot of host time minus recorded breaks. Check for missed breaks after
sleep, a restart or a clock change. Time Tracker never infers work from
activity. If another client changed the record, refresh it. If delivery is
uncertain, check the receipt and the stored operation ID before trying again.

### Optional Toggl Track connection

In Area settings, choose Toggl Track. In Accounts, supply your numeric
Track user ID and [personal API token](https://engineering.toggl.com/docs/authentication/)
in the dedicated credential form. Use only an account authorized by your
organization. Never paste a token into a message or project field. Select
one workspace and project by their numeric IDs, e.g. `123-456`. Use `123-0`
to select only entries with no project. Check IDs against your Track profile,
project URL and authorized [account lists](https://engineering.toggl.com/docs/track/api/me/).
The account, workspace and project are checked again on each request.

Choose **Toggl Track** from the local timer page and **Refresh timer** before
starting. An active timer in any Track workspace blocks a new start. Select
the correct project and stop the entry separately if appropriate. Track
breaks require two entries. Stop the first and explicitly start the next.
No remote action changes your local timer. **Open Track** points to your
browser's timer page, so verify the signed-in user there.

## Examples

**Track a project in Chat.** Ask “Start timing Sketch, tagged client” and
review the proposed start. If you start at 09:00, pause at 09:20, resume at
09:30 and stop at 10:00 on the same morning, the session totals 50 minutes.

**Check a snapshot.** Ask “How long has the timer been running?” The card
shows the project and estimated duration as of the host snapshot, excluding
recorded breaks. It stays fixed as time passes. Ask “How many hours did I
record this week?” for a separate total of closed sessions, with dates, time
zone and excluded overlap. An empty period shows zero. Opening a card never
starts a second timer or exports a file. If the source has changed or access
has expired, check the selected library before requesting a new read.

**Correct a session.** Enter the project, tags, time zone, start, end and
all breaks again. A correction replaces those fields. Use timestamps with
seconds and an explicit UTC offset, such as `2026-11-01T01:30:00-04:00`.
Enter one break per line, for example
`2026-11-01T01:35:00-04:00 / 2026-11-01T01:40:00-04:00`. Check any overlap
before accepting a correction or restoring an archived session.

**Export a week.** In **Export hours**, choose **Week**, enter `2026-01-02`,
select `Asia/Shanghai` and enter a new name such as `sketch-week.csv`. The
report zone determines day boundaries. Select **Show report**, check the
totals, then choose **Prepare CSV** and approve **Save new CSV**. Compare the
returned SHA-256 digest with the preview. Changing the form invalidates the
preview. Never overwrite a file or retry an uncertain save. If the processor
is unavailable, check host support or use a private dataset backup.

Each CSV row contains date, zone, project, tags, seconds and elapsed time.
Sum the seconds column for the total. A leading apostrophe protects cells
that could otherwise be interpreted as formulas.

**Review an online week.** Ask “How many hours did I log in this Toggl
project last week?” Specify Monday to Monday and a time zone. Use **Total
hours** in the view for a manual check. A closed entry from Sunday at 23:00
to Monday at 01:00 contributes two hours to the week in which it started.
The start is inclusive and the upper boundary exclusive. Count overlaps in
full and report unfinished entries separately. Do not add the local total,
even if both sources use the same project name or interval.

**Correct a remote entry.** Read history, enter the ID and just the fields
to change. Blank fields keep their values. Tags replace the whole list and
`-` clears it. To correct a closed interval enter both instants. Preview
and review the user, project, previous version and proposed values. Submit
within five minutes. Live start and stop use execution time. Track lacks
an atomic lock between the final read and a write. Changes may be visible
to workspace members. If a version changes, refresh and preview again.
For uncertain delivery, check the original and history before another action.
**Review CSV rows** uses closed entries only. Confirm saving a new local
file on the requesting device. Exported copies remain after disconnection.

## Requirements

Use Aides 0.8.6 or later with chatSummary v1, service v1, ecosystemServices
v2 and widgetPresentation v1 on the host and client. Local tracking needs no account or network service.
Track requires internet access, a valid account and any applicable plan.
[API limits](https://support.toggl.com/en-us/article/api-webhook-limits-85auc8/)
apply to identity, previews and readbacks too. A quota error (402) or
throttling (429) means wait before refreshing. A request may need several calls.
Use at most 32 days per online query and 64 rows per history or export.
Narrow large requests. Enter full timestamps with seconds and an explicit
offset. Manual intervals must be positive, closed and no longer than 31 days.
The optional export view needs a host with file v1, format v1 and
the data processor.

Use report periods in 2001–2039. Split long sessions before reaching 100
breaks or 256 events. Reports scan up to 600 matching records, including
adjacent days. Exports support up to 100,000 characters. If a report exceeds
these limits, choose a shorter period. The scan stops on overflow instead
of returning an incomplete total.

## Permissions

Grant read access to the selected dataset for snapshots, history, reports
and previews. Review and approve changes before granting a write. Revoking
access or disabling the Area blocks further actions and leaves an open
timer open. Stop it first if appropriate. Uninstalling retains the dataset.

CSV export needs a separate output folder on the host. Select only the
destination in the connector and restrict access to trusted clients.
No input folder, screen observation, input monitoring or background writer
is needed. A history reference shared in Chat includes the project and
start and end times. Share it only when those fields are safe to disclose.

The host controls the personal token and uses the
[Track v9 API](https://engineering.toggl.com/docs/api/time_entries/index.html).
The token itself can be broad. Aides checks `entries.read` for personal
records and `entries.write` additionally for changes. Track's personal
history endpoint can return several projects. Only the chosen pair is
projected. The local model receives only the selected numerical summary
and scope on request. Cloud model use, background sync and indexing are
unavailable. Saving a Track CSV needs storage consent in addition to display.
To disconnect, remove the binding and account in Aides. Reset the token
at Track if necessary. This also affects other integrations using it.
Disconnecting never stops an active timer. Follow the
[Track terms](https://toggl.com/legal/track-terms-of-service).

## Development

### Storage and recovery

The tracker v1 dataset stores projects, tags, UTC instants, starting zones,
intervals, operation IDs and versions. Only the unique active slot identifies
an open timer. Writes require the current revision and edits also need the
observed record version.

Use Aides data management to export a private JSON backup or inspect the
raw CSV. Restore into a separate library before replacing a binding. This
first schema has no older release to migrate. For upgrades, test a separate
copy and check IDs, versions, the unique active slot and durations. Keep
the old library for rollback. Never write newer data with an older schema.

For the offline QuickJS runtime, `python3 tools/zones.py` embeds IANA
transitions from a reviewed macOS tzdata installation. The table includes
2000 and 2040 for boundary handling. Test with the committed table and
refresh it when rules change.

Version 1.2 retains the 1.1 tracker scripts, dataset, widget and export schema.
Check paused timers before upgrading. Reauthorize only the intended operations
when prompted. To roll back in an isolated debug workspace, replace the same
installation with its verified 1.1 archive and reselect the original library.
No remote data migration is needed. Keep prior choices disabled.

### Verification

Use Node.js 24.12+ and set AIDES_COMPONENT_CLI to the absolute path of
`cli/index.mts` from a reviewed tools checkout supporting `connectors/` and widgetPresentation
v1. The [workflow pin](.github/workflows/check.yml) still targets older tools
and needs updating before publication. Export the variable so
the negative Chat declaration tests can run. See [AGENTS.md](AGENTS.md).

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts-chat.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts-toggl.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Install test archives only in an isolated debug workspace. Production requires
the signed official catalog. Keep all four workflow references synchronized. Publishing
requires separate approval.

For an opt-in integration check, set AIDES_DEBUG_SERVER to a disposable debug
AidesServer executable alongside AidesComponentRunner and AidesFormatRunner.
Use the tools checkout above. The test starts its own isolated loopback host
and pairs two synthetic clients, including a host file chooser fixture.

~~~sh
node test/isolated.mts dist/*.zip
# Optional upgrade and rollback with a verified prior archive and sidecar
node test/isolated.mts dist/*.zip /path/to/time-tracker-1.1.0.zip
~~~

For an explicit negative test on an older host without the data processor, set
EXPECT_UNAVAILABLE_DATA=1. Review the printed limitation. The normal test
requires successful creation and independent CSV verification. Use
test/preview.json for offline desktop previews in both languages.

## Contributing

Follow the [contribution guide](CONTRIBUTING.md) and [development
checklist](AGENTS.md). Include a synthetic regression test, permission and
compatibility changes and the verified ZIP digest. Keep archives out of Git
and record user-visible changes in the [changelog](CHANGELOG.md). Official
GitHub Releases document versions for readers and subscribers. Install
only through the signed Aides catalog.

## License

[MIT](LICENSE). Keep the copyright and permission notice in copies.
