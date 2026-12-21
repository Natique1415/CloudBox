import { useMemo, useRef, useState } from 'react'
import { Upload, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'

import Sidebar from '@/components/dashboard/Sidebar'
import Header from '@/components/dashboard/Header'
import FileTable from '@/components/dashboard/FileTable'
import FileDropZone from '@/components/dashboard/FileDropZone'
import UploadProgress from '@/components/dashboard/UploadProgress'
import useFiles from '@/hooks/useFiles'
import useTheme from '@/hooks/useTheme'

function App() {
  const fileInputRef = useRef(null)
  const [activeView, setActiveView] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const { isDarkMode, toggleTheme } = useTheme()
  const {
    files, loading, uploadProgress, downloadingFileId, deletingFileId,
    successMessage, error, refreshFiles, handleUploadFiles,
    handleDownload, handlePreview, handleDelete,
  } = useFiles()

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
    await handleUploadFiles(event.target.files)
    event.target.value = ''
  }

  const viewTitle = activeView === 'recent' ? 'Recent files' : 'All files'

  return (
    <TooltipProvider>
      <FileDropZone onUpload={handleUploadFiles}>
        <Sidebar
          activeView={activeView}
          onNavigate={setActiveView}
        />

        <div className="min-w-0 flex-1">
          <Header
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            isDarkMode={isDarkMode}
            onToggleTheme={toggleTheme}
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
                  onClick={refreshFiles}
                  disabled={loading}
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Refresh
                </Button>

                <Button
                  onClick={handleUploadClick}
                  disabled={Boolean(uploadProgress)}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  {uploadProgress ? 'Uploading...' : 'Upload file'}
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

            {uploadProgress && <UploadProgress {...uploadProgress} />}

            {successMessage && (
              <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300">
                {successMessage}
              </div>
            )}

            {error && (
              <div className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                <span>{error}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={refreshFiles}
                >
                  Refresh list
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
      </FileDropZone>
    </TooltipProvider>
  )
}

export default App
