import { useRef, useState } from 'react'
import { FolderPlus, Upload, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'

import Sidebar from '@/components/dashboard/Sidebar'
import Header from '@/components/dashboard/Header'
import FileTable from '@/components/dashboard/FileTable'
import FileDropZone from '@/components/dashboard/FileDropZone'
import UploadProgress from '@/components/dashboard/UploadProgress'
import FileToolbar from '@/components/dashboard/FileToolbar'
import ItemDialog from '@/components/dashboard/ItemDialog'
import PreviewDialog from '@/components/dashboard/PreviewDialog'
import { fileKind } from '@/lib/fileView'
import useFiles from '@/hooks/useFiles'
import useFileBrowser from '@/hooks/useFileBrowser'
import useItemDrag from '@/hooks/useItemDrag'
import useTheme from '@/hooks/useTheme'

function App() {
  const fileInputRef = useRef(null)
  const [editor, setEditor] = useState(null)
  const [preview, setPreview] = useState(null)
  const { isDarkMode, toggleTheme } = useTheme()
  const {
    files, loading, uploadProgress, movingId, downloadingFileId, deletingFileId,
    successMessage, error, refreshFiles, handleUploadFiles,
    handleDownload, handlePreview, handleDelete, handleSave, handleMove,
  } = useFiles()

  const browser = useFileBrowser(files)
  const { activeView, parentId, folders } = browser
  const drag = useItemDrag(folders, handleMove)
  const uploadHere = (selected) => handleUploadFiles(selected, parentId)

  const handleUploadClick = () => {
    fileInputRef.current?.click()
  }

  const handleFileUpload = async (event) => {
    await uploadHere(event.target.files)
    event.target.value = ''
  }

  const viewTitle = activeView === 'recent' ? 'Recent files' : 'All files'
  const viewDescription = activeView === 'recent'
    ? 'Your most recently uploaded files.'
    : 'Manage your uploaded files.'

  return (
    <TooltipProvider>
      <FileDropZone onUpload={uploadHere}>
        <Sidebar
          activeView={activeView}
          onNavigate={browser.navigate}
          rootDropProps={drag.destinationProps(null)}
        />

        <div className="min-w-0 flex-1">
          <Header
            searchQuery={browser.search}
            onSearchChange={browser.setSearch}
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
                  {drag.dragging ? 'Drop on a folder to move this item.' : viewDescription}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  onClick={refreshFiles}
                  disabled={loading}
                >
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Refresh
                </Button>

                {activeView === 'all' && (
                  <Button variant="outline" onClick={() => setEditor({ action: 'create' })}>
                    <FolderPlus /> New folder
                  </Button>
                )}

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

            <FileToolbar {...browser.toolbar} loading={loading} destinationProps={drag.destinationProps} />

            {loading ? (
              <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
                Loading your files...
              </div>
            ) : (
              <FileTable
                files={browser.items}
                layout={browser.layout}
                drag={drag}
                movingId={movingId}
                emptyMessage={browser.emptyMessage}
                onOpen={browser.openFolder}
                onEdit={(action, item) => setEditor({ action, item })}
                onPreview={(file) => fileKind(file) === 'pdf' ? handlePreview(file) : setPreview(file)}
                onDownload={handleDownload}
                onDelete={handleDelete}
                downloadingFileId={downloadingFileId}
                deletingFileId={deletingFileId}
              />
            )}
          </main>
        </div>
      </FileDropZone>
      {editor && (
        <ItemDialog {...editor} folders={folders} parentId={parentId}
          onSave={handleSave} onClose={() => setEditor(null)} />
      )}
      {preview && <PreviewDialog file={preview} onClose={() => setPreview(null)} />}
    </TooltipProvider>
  )
}

export default App
