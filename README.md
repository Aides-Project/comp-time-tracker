# Time Tracker

## Overview

Use Time Tracker in Aides to log project hours, record breaks and check how
much time you spent on each project. Everyone using the same time library
shares one timer. Pausing it keeps the timer reserved for that project.

## Features

- Start, pause, resume and stop a tagged session in the **Time Tracker** view
  or with the **Track time** Skill. The read-only **Current timer** widget
  opens the view and can refresh its snapshot once a minute while visible.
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

## Requirements

Use Aides 0.8.3 or later with chatSummary v1 on the host and client.
Tracking requires no separate account or network service.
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

### Verification

Use Node.js 24.12+ and set AIDES_COMPONENT_CLI to the absolute path of a
compatible components checkout's cli/index.mts. Export the variable so
the negative Chat declaration tests can run. See [AGENTS.md](AGENTS.md).

~~~sh
for check in inspect validate locales test
do
  node "$AIDES_COMPONENT_CLI" "$check" component || exit 1
done
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts.json
node "$AIDES_COMPONENT_CLI" test component test/fixtures/contracts-chat.json
node --test test/*.test.mjs
node "$AIDES_COMPONENT_CLI" package component dist
node "$AIDES_COMPONENT_CLI" verify dist/*.zip dist/*.sha256
~~~

Install test archives only in an isolated debug workspace. Production requires
the signed official catalog. Keep both workflow pins synchronized. Publishing
requires separate approval.

For an opt-in integration check, set AIDES_DEBUG_SERVER to a disposable debug
AidesServer executable alongside AidesComponentRunner and AidesFormatRunner.
Use the tools checkout above. The test starts its own isolated loopback host
and pairs two synthetic clients, including a host file chooser fixture.

~~~sh
node test/isolated.mts dist/*.zip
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
