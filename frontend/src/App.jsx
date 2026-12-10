
import { useCallback, useEffect, useRef, useState } from 'react'
import { Upload, Loader2, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'

import Sidebar from '@/components/dashboard/Sidebar'
import Header from '@/components/dashboard/Header'
import FileTable from '@/components/dashboard/FileTable'

const API_URL = import.meta.env.VITE_API_URL

function App() {
  const fileInputRef = useRef(null)

  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)
  const [uploadMessage, setUploadMessage] = useState(null)

  const fetchFiles = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`${API_URL}/files`)

      if (!response.ok) {
        throw new Error('Could not retrieve your files.')
      }

      const data = await response.json()
      setFiles(data.files || [])
    } catch (err) {
      setError(err.message || 'Failed to load files.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchFiles()
  }, [fetchFiles])

  async function handleFileUpload(event) {
    const file = event.target.files?.[0]

    if (!file) return

    setUploading(true)
    setUploadMessage(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const response = await fetch(`${API_URL}/files/upload`, {
        method: 'POST',
        body: formData,
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          typeof data.detail === 'string'
            ? data.detail
            : 'File upload failed.'
        )
      }

      setUploadMessage({
        type: 'success',
        text: `${file.name} uploaded successfully.`,
      })

      await fetchFiles()
    } catch (err) {
      setUploadMessage({
        type: 'error',
        text: err.message || 'Something went wrong during upload.',
      })
    } finally {
      setUploading(false)
      event.target.value = ''
    }
  }

  return (
    <TooltipProvider>
      <div className="flex min-h-screen bg-gray-50">
        <Sidebar />

        <div className="min-w-0 flex-1">
          <Header />

          <main className="p-4 sm:p-6 lg:p-8">
            <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  All files
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                  Manage and access your stored files.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  title="Refresh files"
                  onClick={fetchFiles}
                  disabled={loading}
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                  />
                </Button>

                <input
                  ref={fileInputRef}
                  type="file"
                  className="hidden"
                  onChange={handleFileUpload}
                />

                <Button
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="mr-2 h-4 w-4" />
                  )}
                  {uploading ? 'Uploading...' : 'Upload file'}
                </Button>
              </div>
            </div>

            {uploadMessage && (
              <div
                role="status"
                className={`mb-5 rounded-lg border px-4 py-3 text-sm ${uploadMessage.type === 'success'
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : 'border-red-200 bg-red-50 text-red-700'
                  }`}
              >
                {uploadMessage.text}
              </div>
            )}

            {error && (
              <div className="mb-5 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <span>{error}</span>
                <Button variant="outline" size="sm" onClick={fetchFiles}>
                  Retry
                </Button>
              </div>
            )}

            {loading ? (
              <div className="rounded-xl border bg-white p-8 text-center text-sm text-gray-500">
                <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                Loading your files...
              </div>
            ) : (
              <FileTable files={files} />
            )}

            <p className="mt-4 text-sm text-gray-500">
              {files.length} {files.length === 1 ? 'file' : 'files'} stored
            </p>
          </main>
        </div>
      </div>
    </TooltipProvider>
  )
}

export default App
