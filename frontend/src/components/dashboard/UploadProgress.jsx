import { LoaderCircle, Upload } from 'lucide-react'

export default function UploadProgress({ filename, current, total, percent }) {
  const saving = percent === 100
  const label = total > 1 ? `File ${current} of ${total}` : 'File'

  return (
    <div className="mb-4 rounded-xl border bg-card p-4 text-sm">
      <div className="mb-3 flex items-center gap-3">
        {saving
          ? <LoaderCircle className="size-4 shrink-0 animate-spin text-blue-500" />
          : <Upload className="size-4 shrink-0 text-blue-500" />}
        <div role="status" className="min-w-0 flex-1">
          <div className="truncate font-medium" title={filename}>{filename}</div>
          <div className="text-xs text-muted-foreground">
            {label} · {saving ? 'Saving to CloudBox…' : 'Uploading…'}
          </div>
        </div>
        {percent !== null && <span className="font-medium tabular-nums">{percent}%</span>}
      </div>
      <progress
        aria-label={`Upload progress for ${filename}`}
        className="block h-2 w-full overflow-hidden rounded-full accent-blue-600"
        max={100}
        value={percent ?? undefined}
      />
    </div>
  )
}
