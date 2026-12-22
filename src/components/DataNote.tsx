import { formatDate } from '../lib/format'
import { strings } from '../strings'

const STALE_AFTER_MS = 92 * 24 * 60 * 60 * 1000

export function DataNote({ snapshotDate, now }: { snapshotDate: string; now: number }) {
  return (
    <div className="text-sm text-muted">
      {now - Date.parse(snapshotDate) > STALE_AFTER_MS && <p className="mb-2">{strings.oldData}</p>}
      <details>
        <summary className="w-fit cursor-pointer py-1 underline">{strings.about}</summary>
        <p className="mt-2">{strings.dataNote(formatDate(snapshotDate))}</p>
        <p className="mt-2">{strings.mapPrivacy}</p>
        <p className="mt-2 flex flex-wrap gap-x-4">
          <a className="py-1 underline" href="https://www.suomi.fi/">
            {strings.catalogueCredit}
          </a>
          <a className="py-1 underline" href="https://www.openstreetmap.org/copyright">
            {strings.osmCredit}
          </a>
          <a className="py-1 underline" href="https://www.geonames.org/">
            {strings.placesCredit}
          </a>
          <a className="py-1 underline" href="https://creativecommons.org/licenses/by/4.0/">
            {strings.placesLicense}
          </a>
        </p>
      </details>
    </div>
  )
}
