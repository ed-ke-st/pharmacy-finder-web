# ADR 001: Build the pharmacy list from the Suomi.fi service catalogue

Status: accepted by Edward Stewart for this project, 2026-12-22. A production app would need further investigation, described below.

**Context.** The app needs every pharmacy in Finland, with a position and the right to redistribute it.

The first version used OpenStreetMap alone. It had 775 pharmacies against the association's count of 828, and lacked real ones in towns such as Kankaanpää. An independent review then found that the Association of Finnish Pharmacies publishes its members in the Suomi.fi Finnish Service Catalogue (PTV). PTV has an open API and is CC0.

**Options.**

| Source | For | Against |
| --- | --- | --- |
| PTV | Published by the pharmacies' own association. All 795 locations were updated in 2026. | No university pharmacies. 13 have no position, and a few positions are wrong. |
| OpenStreetMap | Often placed at the door. Includes the university pharmacies. | About 1 in 16 pharmacies missing. |
| Live places API | Fresh | Sends the user's location to a third party. |

**Decision.** Ship a dated snapshot, built by `scripts/build-data.mjs`:

- PTV is the base. Its ETRS-TM35FIN positions are converted to WGS84.
- OpenStreetMap adds the 18 university pharmacies.
- OpenStreetMap also gives a position to 11 of the 13 pharmacies that have none in PTV. The other two are left out.
- For 4 pharmacies, both sources give the same address but positions more than 500 m apart. We use the OpenStreetMap position, judging that a mapped point is more reliable than an address lookup.
- Pharmacies found only in OpenStreetMap are not added, because they may have closed. `data/audit.json` lists those more than 1 km from any shipped pharmacy.

**Consequences.** 811 pharmacies ship. The combined file is under the ODbL, because it includes OpenStreetMap data. PTV also has opening hours, but a snapshot of them would go stale, so the app does not show them.

**Before production.** This source is good enough for a demonstration. For a real product, the data would need more work:

- Explain the gap between the 811 pharmacies here and the association's count of 828, ideally with the association or the medicines agency, Fimea.
- Check positions against a second source, starting with the pharmacies where PTV and OpenStreetMap disagree.
- Refresh the data on a schedule, and decide how quickly openings, closures and moves must appear.
- Find a reliable live source before showing opening hours.

**Verification.** The build stops on a partial download, a duplicate id, an invalid position or a sudden drop in count. Tests check the shipped files and the coordinate conversion. About 80% of the PTV pharmacies are within 100 m of an OpenStreetMap one.
