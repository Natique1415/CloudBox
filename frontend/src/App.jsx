
import { useRef, useState } from 'react'
import { Upload, Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'

import Sidebar from '@/components/dashboard/Sidebar'
import Header from '@/components/dashboard/Header'
import FileTable from '@/components/dashboard/FileTable'

const API_URL = import.meta.env.VITE_API_URL //|| 'http://127.0.0.1:8000'

function App() {
  const fileInputRef = useRef(null)

  const [uploading, setUploading] = useState(false)
  const [uploadMessage, setUploadMessage] = useState(null)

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
    } catch (error) {
      setUploadMessage({
        type: 'error',
        text: error.message || 'Something went wrong during upload.',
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

            <FileTable />
          </main>
        </div>
      </div>
    </TooltipProvider>
  )
}

export default App
