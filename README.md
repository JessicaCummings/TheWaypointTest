# The Waypoint: UAT site (version 5.1, sample data)

Static, clickable prototype of the proposed Waypoint site, with a built-in feedback layer for board and UAT reviewers.

Live site (after enabling Pages): https://jessicacummings.github.io/TheWaypointTest/

## How reviewers leave feedback
1. Click **Leave feedback** in the bar at the bottom of any screen.
2. Pick Pin, Area (click and drag), Element or Whole page.
3. Choose one or more tags (Wording, Color, Accessibility, Layout, Navigation, and more), write the comment, submit.

Comments are saved on the reviewer's device first, then sent to a Google Sheet. **My comments** lets a reviewer see and export their own as CSV.

## Structure
- `index.html`: hub linking all 41 screens
- `PF-*.dc.html`, `EF-*.dc.html`: design screens (exported from the Waypoint Design canvas)
- `_runtime/`, `assets/`: runtime and images the screens need
- `feedback/feedback.js`: the overlay. `feedback/config.js`: settings (endpoint, version, site name)
- `tools/google-sheet/`: Apps Script that writes comments to the Sheet, with setup steps

## Publish
Settings > Pages > Deploy from a branch > `main` / root.

## Notes
- All content is sample data. Pages carry `noindex`, but the site is public to anyone with the link.
- Do not put real customer data in screens or comments.
