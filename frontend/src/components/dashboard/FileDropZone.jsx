import { useRef, useState } from 'react'
import { CloudUpload } from 'lucide-react'

function hasFiles(event) {
  return Array.from(event.dataTransfer.types || []).includes('Files')
}

export default function FileDropZone({ onUpload, children }) {
  const [isDragging, setIsDragging] = useState(false)
  // Nested elements also fire drag events. Hide the overlay only on the last leave.
  const dragCounterRef = useRef(0)

  const handleDragEnter = (event) => {
    if (!hasFiles(event)) return

    event.preventDefault()
    dragCounterRef.current += 1
    setIsDragging(true)
  }

  const handleDragLeave = (event) => {
    if (!hasFiles(event)) return

    event.preventDefault()
    dragCounterRef.current -= 1

    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0
      setIsDragging(false)
    }
  }

  const handleDragOver = (event) => {
    if (!hasFiles(event)) return

    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const handleDrop = (event) => {
    if (!hasFiles(event)) return

    event.preventDefault()

    dragCounterRef.current = 0
    setIsDragging(false)

    onUpload(event.dataTransfer.files)
  }

  return (
    <div
      className="flex min-h-screen flex-col bg-background text-foreground md:flex-row"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {children}
      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-blue-600/10 p-6 backdrop-blur-sm">
          <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-500 bg-background/95">
            <CloudUpload className="mb-4 h-16 w-16 text-blue-600" />

            <h2 className="text-2xl font-semibold text-foreground">
              Drop files to upload
            </h2>

            <p className="mt-2 text-sm text-muted-foreground">
              Release your files anywhere to upload them to CloudBox.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
