import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { fetchFileBlob } from '@/services/files'
import { fileKind } from '@/lib/fileView'

const textLimit = 256 * 1024

export default function PreviewDialog({ file, onClose }) {
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const image = fileKind(file) === 'image'

  useEffect(() => {
    const controller = new AbortController()
    let url
    async function load() {
      try {
        const blob = await fetchFileBlob(file.file_id, 'Could not load preview.', controller.signal)
        if (controller.signal.aborted) return
        if (image) {
          url = URL.createObjectURL(blob)
          setPreview({ url })
        } else {
          const text = await blob.slice(0, textLimit).text()
          if (!controller.signal.aborted) setPreview({ text, truncated: blob.size > textLimit })
        }
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message)
      }
    }
    load()
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [file.file_id, image])

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-3xl">
        <DialogTitle className="truncate pr-8">{file.filename}</DialogTitle>
        {error ? <p role="alert" className="text-destructive">{error}</p>
          : !preview ? <p role="status">Loading preview…</p>
          : image ? (
            <img className="mx-auto max-h-[70vh] rounded-lg object-contain" src={preview.url}
              alt={file.filename} onError={() => setError('This image could not be displayed.')} />
          ) : (
            <>
              <pre className="max-h-[65vh] overflow-auto rounded-lg bg-muted p-4 whitespace-pre-wrap break-all">
                {preview.text || 'This file is empty.'}
              </pre>
              {preview.truncated && <p>Showing the first 256 KB. Download the file to read the rest.</p>}
            </>
          )}
      </DialogContent>
    </Dialog>
  )
}
