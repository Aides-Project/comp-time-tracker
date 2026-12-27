# Changelog

## Unreleased

- Preview the local timer in three sizes with a static example. The preview
  never reads your library or connects to Toggl.
- Requires Aides 0.8.6 or later. The connector directory has moved to
  `connectors/`. Existing libraries and permissions stay unchanged.

## 1.2.0

### Added

- Connect one optional Toggl Track project. Check the timer, start or stop an entry, add past time and review changes to descriptions, tags and closed intervals.
- Check personal history, summarize hours with a local model and save approved closed entries as CSV.

### Upgrade

- Requires Aides 0.8.3 with ecosystemServices v2. Reconfirm local access when prompted. Your original library, paused timer and widget stay separate from online records.

## 1.1.0

### Added

- Check a read-only timer snapshot in Chat with its time, state and estimated
  duration. See closed-session totals separately with the report dates, time
  zone and excluded overlap. Both summaries support English and Simplified
  Chinese. CSV export remains in Export hours.

### Upgrade

- Requires Aides 0.8.3 or later and chatSummary v1. Existing time libraries,
  approvals and access scopes stay unchanged.

## 1.0.0

### Added

- Track tagged projects with a single shared timer, explicit pauses, host snapshots, conflict checks and restart recovery.
- Add explicit corrections, archival, date-aware reports with overlap handling and output-only CSV staging and creation.
- Add English and Simplified Chinese timer controls, read-only widget, report and CSV views, scoped Chat references and isolated two-client regression checks.
