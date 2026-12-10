
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Upload, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'

import Sidebar from '@/components/dashboard/Sidebar'
import Header from '@/components/dashboard/Header'
import FileTable from '@/components/dashboard/FileTable'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

function App() {
  const fileInputRef = useRef(null)

  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [downloadingFileId, setDownloadingFileId] = useState(null)
  const [deletingFileId, setDeletingFileId] = useState(null)

  const [activeView, setActiveView] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  const [error, setError] = useState('')
  const [uploadMessage, setUploadMessage] = useState('')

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

  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0]

    if (!file) return

    try {
      setUploading(true)
      setError('')
      setUploadMessage('')

      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch(`${API_URL}/files/upload`, {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.detail || 'File upload failed')
      }

      setUploadMessage(`"${file.name}" uploaded successfully.`)
      await fetchFiles()
    } catch (err) {
      setError(err.message || 'File upload failed.')
    } finally {
      setUploading(false)
      event.target.value = ''
    }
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
    const confirmed = window.confirm(
      `Are you sure you want to delete "${file.filename}"?`
    )

    if (!confirmed) return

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
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar
          activeView={activeView}
          onNavigate={setActiveView}
        />

        <div className="min-w-0 flex-1">
          <Header
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />

          <main className="p-4 md:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold text-gray-900">
                  {viewTitle}
                </h1>
                <p className="mt-1 text-sm text-gray-500">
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
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </div>
            </div>

            {uploadMessage && (
              <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
                {uploadMessage}
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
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

            <div className="mb-3 text-sm text-gray-500">
              {loading
                ? 'Loading files...'
                : `${visibleFiles.length} files`}
            </div>

            {loading ? (
              <div className="rounded-xl border bg-white p-8 text-center text-sm text-gray-500">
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
      </div>
    </TooltipProvider>
  )
}

export default App
