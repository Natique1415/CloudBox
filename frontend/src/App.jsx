
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Upload, RefreshCw, CloudUpload } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'

import Sidebar from '@/components/dashboard/Sidebar'
import Header from '@/components/dashboard/Header'
import FileTable from '@/components/dashboard/FileTable'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function App() {
  const fileInputRef = useRef(null)
  const dragCounterRef = useRef(0)

  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [downloadingFileId, setDownloadingFileId] = useState(null)
  const [deletingFileId, setDeletingFileId] = useState(null)

  const [activeView, setActiveView] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [error, setError] = useState('')
  const [uploadMessage, setUploadMessage] = useState('')

  // Initialize theme from saved preference or system preference.
  const [isDarkMode, setIsDarkMode] = useState(() => {
    const savedTheme = localStorage.getItem('cloudbox-theme')

    if (savedTheme) {
      return savedTheme === 'dark'
    }

    return window.matchMedia('(prefers-color-scheme: dark)').matches
  })

  // Apply theme and persist the user's preference.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode)

    localStorage.setItem(
      'cloudbox-theme',
      isDarkMode ? 'dark' : 'light'
    )
  }, [isDarkMode])

  const fetchFiles = useCallback(async () => {
    try {
      setLoading(true)
      setError('')

      const response = await fetch(`${API_URL}/files`)

      if (!response.ok) {
        throw new Error('Failed to fetch files')
      }

      const data = await response.json()
      setFiles(data.files || [])
    } catch (err) {
      setError(err.message || 'Something went wrong while fetching files.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchFiles()
  }, [fetchFiles])

  // Automatically dismiss success messages after 4 seconds.
  useEffect(() => {
    if (!uploadMessage) return

    const timer = setTimeout(() => {
      setUploadMessage('')
    }, 4000)

    return () => clearTimeout(timer)
  }, [uploadMessage])

  // Automatically dismiss error messages after 6 seconds.
  useEffect(() => {
    if (!error) return

    const timer = setTimeout(() => {
      setError('')
    }, 6000)

    return () => clearTimeout(timer)
  }, [error])

  // Filter and sort files based on the selected view and search query.
  const visibleFiles = useMemo(() => {
    let result = [...files]

    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase()

      result = result.filter((file) =>
        file.filename?.toLowerCase().includes(query)
      )
    }

    if (activeView === 'recent') {
      result.sort((a, b) => {
        const dateA = new Date(a.uploaded_at).getTime() || 0
        const dateB = new Date(b.uploaded_at).getTime() || 0

        return dateB - dateA
      })
    }

    return result
  }, [files, searchQuery, activeView])

  const handleUploadClick = () => {
    fileInputRef.current?.click()
  }

  // Upload one or multiple files sequentially.
  const handleUploadFiles = async (fileList) => {
    const selectedFiles = Array.from(fileList || [])

    if (!selectedFiles.length || uploading) return

    try {
      setUploading(true)
      setError('')
      setUploadMessage('')

      const successfulFiles = []
      const failedFiles = []

      for (const file of selectedFiles) {
        try {
          const formData = new FormData()
          formData.append('file', file)

          const response = await fetch(`${API_URL}/files/upload`, {
            method: 'POST',
            body: formData,
          })

          if (!response.ok) {
            const data = await response.json().catch(() => ({}))
            throw new Error(data.detail || 'Upload failed')
          }

          successfulFiles.push(file.name)
        } catch (err) {
          failedFiles.push(`${file.name}: ${err.message}`)
        }
      }

      if (successfulFiles.length) {
        setUploadMessage(
          successfulFiles.length === 1
            ? `"${successfulFiles[0]}" uploaded successfully.`
            : `${successfulFiles.length} files uploaded successfully.`
        )

        await fetchFiles()
      }

      if (failedFiles.length) {
        setError(`Some files could not be uploaded: ${failedFiles.join('; ')}`)
      }
    } finally {
      setUploading(false)
    }
  }

  const handleFileUpload = async (event) => {
    await handleUploadFiles(event.target.files)
    event.target.value = ''
  }

  // Detect when files are dragged over the dashboard.
  const handleDragEnter = (event) => {
    if (!Array.from(event.dataTransfer.types || []).includes('Files')) return

    event.preventDefault()
    dragCounterRef.current += 1
    setIsDragging(true)
  }

  const handleDragLeave = (event) => {
    if (!Array.from(event.dataTransfer.types || []).includes('Files')) return

    event.preventDefault()
    dragCounterRef.current -= 1

    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0
      setIsDragging(false)
    }
  }

  const handleDragOver = (event) => {
    if (!Array.from(event.dataTransfer.types || []).includes('Files')) return

    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const handleDrop = async (event) => {
    if (!Array.from(event.dataTransfer.types || []).includes('Files')) return

    event.preventDefault()

    dragCounterRef.current = 0
    setIsDragging(false)

    await handleUploadFiles(event.dataTransfer.files)
  }

  const handleDownload = async (file) => {
    try {
      setDownloadingFileId(file.file_id)
      setError('')
      setUploadMessage('')

      const response = await fetch(
        `${API_URL}/files/${file.file_id}/download`
      )

      if (!response.ok) {
        throw new Error('Failed to download file')
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)

      const link = document.createElement('a')
      link.href = url
      link.download = file.filename

      document.body.appendChild(link)
      link.click()
      link.remove()

      window.URL.revokeObjectURL(url)
    } catch (err) {
      setError(err.message || 'File download failed.')
    } finally {
      setDownloadingFileId(null)
    }
  }

  const handlePreview = async (file) => {
    let previewTab = null

    try {
      setError('')

      previewTab = window.open('', '_blank')

      if (!previewTab) {
        throw new Error('Please allow pop-ups to preview PDF files.')
      }

      previewTab.document.title = `Loading ${file.filename}...`
      previewTab.document.body.innerHTML =
        '<p style="font-family: sans-serif; padding: 24px;">Loading PDF...</p>'

      const response = await fetch(
        `${API_URL}/files/${file.file_id}/download`
      )

      if (!response.ok) {
        throw new Error('Failed to load PDF')
      }

      const blob = await response.blob()
      const pdfBlob = new Blob([blob], { type: 'application/pdf' })
      const url = window.URL.createObjectURL(pdfBlob)

      previewTab.location.href = url

      setTimeout(() => {
        window.URL.revokeObjectURL(url)
      }, 60000)
    } catch (err) {
      if (previewTab && !previewTab.closed) {
        previewTab.close()
      }

      setError(err.message || 'Unable to preview this PDF.')
    }
  }

  const handleDelete = async (file) => {
    try {
      setDeletingFileId(file.file_id)
      setError('')
      setUploadMessage('')

      const response = await fetch(
        `${API_URL}/files/${file.file_id}`,
        { method: 'DELETE' }
      )

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.detail || 'Failed to delete file')
      }

      setUploadMessage(`"${file.filename}" deleted successfully.`)
      await fetchFiles()
    } catch (err) {
      setError(err.message || 'File deletion failed.')
    } finally {
      setDeletingFileId(null)
    }
  }

  const viewTitle = activeView === 'recent' ? 'Recent files' : 'All files'

  return (
    <TooltipProvider>
      <div
        className="flex min-h-screen bg-background text-foreground"
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        <Sidebar
          activeView={activeView}
          onNavigate={setActiveView}
        />

        <div className="min-w-0 flex-1">
          <Header
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            isDarkMode={isDarkMode}
            onToggleTheme={() => setIsDarkMode((prev) => !prev)}
          />

          <main className="p-4 md:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold text-foreground">
                  {viewTitle}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {activeView === 'recent'
                    ? 'Your most recently uploaded files.'
                    : 'Manage your uploaded files.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={fetchFiles}
                  disabled={loading}
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Refresh
                </Button>

                <Button
                  onClick={handleUploadClick}
                  disabled={uploading}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {uploading ? 'Uploading...' : 'Upload file'}
                </Button>

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </div>
            </div>

            {uploadMessage && (
              <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300">
                {uploadMessage}
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                <span>{error}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={fetchFiles}
                >
                  Retry
                </Button>
              </div>
            )}

            <div className="mb-3 text-sm text-muted-foreground">
              {loading
                ? 'Loading files...'
                : `${visibleFiles.length} files`}
            </div>

            {loading ? (
              <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
                Loading your files...
              </div>
            ) : (
              <FileTable
                files={visibleFiles}
                emptyMessage={
                  searchQuery.trim()
                    ? 'No files match your search.'
                    : activeView === 'recent'
                      ? 'No recent files.'
                      : 'No files uploaded yet.'
                }
                onPreview={handlePreview}
                onDownload={handleDownload}
                onDelete={handleDelete}
                downloadingFileId={downloadingFileId}
                deletingFileId={deletingFileId}
              />
            )}
          </main>
        </div>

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
    </TooltipProvider>
  )
}

export default App
