# Changelog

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
