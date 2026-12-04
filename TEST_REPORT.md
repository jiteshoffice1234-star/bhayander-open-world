# TEST REPORT

## v0.1.0 "First Drive" - tested 2026-12-04 ~21:30 IST

Environment: live GitHub Pages build in a real browser session (1280x800).

| Check | Result |
| --- | --- |
| Page loads, no 404s | PASS (favicon 404 silenced) |
| Main menu renders (title, 4 buttons) | PASS (screenshot verified) |
| NEW GAME starts world build | PASS (loading -> HUD appears) |
| HUD: money Rs.2,500, 5 stars, health bar, objective | PASS (DOM verified) |
| Minimap draws road grid + railway line | PASS (screenshot verified) |
| 3D scene renders | FAILED in first live test: LANDMARKS registry was not attached to the World instance, HUD drawMap threw every frame and aborted the render before the canvas was painted. Fixed in commit 6168692 (registry attached, drawMap guarded). Re-test pending Pages cache expiry (10 min). |
| console errors after fix | pending re-test |

## Notes
- The first live test caught a real startup crash, exactly the kind the game must never ship
  with. The fix is architectural: the landmark registry is now instance state, and the HUD
  tolerates a missing registry instead of crashing the frame loop.
