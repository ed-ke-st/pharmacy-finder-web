# Accessibility

The target is WCAG 2.2 level AA. We checked against it as described here, but this is not a formal audit or a claim of conformance.

## Checked on 2026-12-22, in Chrome

| Area | How | Result |
| --- | --- | --- |
| Automated rules | axe, WCAG 2.0 to 2.2 A and AA plus best practice, in ten screen states | No violations. axe could not judge text over the map, so we worked that out by hand. |
| Contrast | Calculated for each colour pair, light and dark, including over the map | Text is at least 6.2:1. Pins, borders and focus rings are at least 3:1. |
| Keyboard | Browser test of the whole flow | Works. Closed details stay out of the tab order. |
| Zoom | 320 × 256 px, the same as 400% zoom on a 1280 × 1024 screen | No sideways scrolling and nothing covered. |
| Text | 200% text size, and WCAG text spacing | Nothing cut off. |
| High contrast mode | Forced colours in Chrome | Buttons, pins and the location dot stay visible. |
| Motion | Browser test | The pulse on the nearest pin stops after 4.8 seconds. With reduced motion on, nothing pulses, slides or flies. |
| Code review | A second Claude agent read the code for what tools miss | Eight findings, all fixed. |

## Choices worth knowing

- The list holds everything the map shows, so the pins are hidden from screen readers. Pressing a pin moves focus to its place in the list.
- After a search, focus moves to the answer. If someone is typing when their location arrives, focus stays put and the answer is announced instead.
- Any warning about the answer is part of what is announced.
- The map can be moved without dragging: tap a spot to centre it, and use the zoom buttons.
- The pulse is short on purpose. WCAG 2.2.2 asks for a pause control on anything that moves for more than five seconds.

## Still needs a person

Edward tried the app on an Android phone and an iPad on 2026-12-24, and it worked as expected. That was ordinary use, not an accessibility check. No one has used a screen reader or an iPhone with this app yet.

1. **VoiceOver on a Mac and an iPhone, and NVDA on Windows.** Find a pharmacy by location and by town. Is each answer read once, with its warning? Is "Finding your location…" read twice?
2. **The location prompt.** Allow it, deny it and ignore it with a screen reader on. Is the outcome announced?
3. **Voice Control.** Say "Click My location", "Click Zoom in" and "Click Directions in Google Maps".
4. **The map in NVDA.** Do the arrow keys move the map, and does the stop make sense?
5. **Safari and Firefox.** Repeat the keyboard flow.
