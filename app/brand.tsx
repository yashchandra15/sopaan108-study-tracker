export default function Brand({ onHome }: { onHome: () => void }) {
  return (
    <button type="button" className="sopaan-brand" onClick={onHome}
      aria-label="Sopaan108 · Every Step Counts · Dashboard" title="Sopaan108 · Every Step Counts">
      <img src="/sopaan108.webp" alt="Sopaan108 · Every Step Counts"
        width={1842} height={854} decoding="sync" />
    </button>
  )
}
