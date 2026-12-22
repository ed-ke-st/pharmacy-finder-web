/** The wording and links that OpenFreeMap asks for. Keep it visible over the map. */
export function MapCredit({ className = '' }: { className?: string }) {
  return (
    <p className={`w-fit rounded bg-surface/90 px-2 py-0.5 text-xs text-ink ${className}`}>
      <a className="underline" href="https://openfreemap.org">
        OpenFreeMap
      </a>{' '}
      <a className="underline" href="https://www.openmaptiles.org/">
        © OpenMapTiles
      </a>{' '}
      Data from{' '}
      <a className="underline" href="https://www.openstreetmap.org/copyright">
        OpenStreetMap
      </a>
    </p>
  )
}
