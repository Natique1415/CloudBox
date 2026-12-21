import { useCallback, useEffect, useState } from 'react'
import { deleteFile, downloadFile, listFiles, previewPdf, saveItem, uploadFile } from '@/services/files'

function useTimedMessage(duration) {
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), duration)
    return () => clearTimeout(timer)
  }, [message, duration])

  return [message, setMessage]
}

export default function useFiles() {
  const [files, setFiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploadProgress, setUploadProgress] = useState(null)
  const [downloadingFileId, setDownloadingFileId] = useState(null)
  const [deletingFileId, setDeletingFileId] = useState(null)
  const [movingId, setMovingId] = useState(null)
  const [successMessage, setSuccessMessage] = useTimedMessage(4000)
  const [error, setError] = useTimedMessage(6000)

  const loadFiles = useCallback((signal) => {
    return listFiles(signal)
      .then((data) => {
        if (!signal?.aborted) setFiles(data)
      })
      .catch((err) => {
        if (!signal?.aborted) {
          setError(err.message || 'Something went wrong while fetching files.')
        }
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false)
      })
  }, [setError])

  useEffect(() => {
    const controller = new AbortController()
    loadFiles(controller.signal)
    return () => controller.abort()
  }, [loadFiles])

  function refreshFiles() {
    setLoading(true)
    setError('')
    return loadFiles()
  }

  async function handleUploadFiles(fileList, parentId) {
    const selectedFiles = Array.from(fileList || [])
    if (!selectedFiles.length || uploadProgress) return

    setError('')
    setSuccessMessage('')

    try {
      const successfulFiles = []
      const failedFiles = []

      // Each file gets its own request so a failure doesn't stop the batch.
      for (const [index, file] of selectedFiles.entries()) {
        const reportProgress = (percent) => setUploadProgress({
          filename: file.name, current: index + 1, total: selectedFiles.length, percent,
        })
        reportProgress(0)
        try {
          await uploadFile(file, reportProgress, parentId)
          successfulFiles.push(file.name)
        } catch (err) {
          failedFiles.push(`${file.name}: ${err.message}`)
        }
      }

      if (successfulFiles.length) {
        setSuccessMessage(
          successfulFiles.length === 1
            ? `"${successfulFiles[0]}" uploaded successfully.`
            : `${successfulFiles.length} files uploaded successfully.`
        )
        refreshFiles()
      }

      if (failedFiles.length) {
        setError(`Some files could not be uploaded: ${failedFiles.join('; ')}`)
      }
    } finally {
      setUploadProgress(null)
    }
  }

  async function handleSave(fileId, changes) {
    const item = await saveItem(fileId, changes)
    setFiles((items) => fileId
      ? items.map((entry) => entry.file_id === fileId ? item : entry)
      : [...items, item])
    setError('')
    const action = !fileId ? 'created' : 'filename' in changes ? 'renamed' : 'moved'
    setSuccessMessage(`"${item.filename}" ${action} successfully.`)
  }

  async function handleMove(fileId, parentId) {
    setMovingId(fileId)
    setError('')
    setSuccessMessage('')
    try {
      await handleSave(fileId, { parent_id: parentId })
    } catch (err) {
      setError(err.message || 'Could not move this item.')
    } finally {
      setMovingId(null)
    }
  }

  async function handleDownload(file) {
    setDownloadingFileId(file.file_id)
    setError('')
    setSuccessMessage('')
    try {
      await downloadFile(file)
    } catch (err) {
      setError(err.message || 'File download failed.')
    } finally {
      setDownloadingFileId(null)
    }
  }

  async function handlePreview(file) {
    setError('')
    try {
      await previewPdf(file)
    } catch (err) {
      setError(err.message || 'Unable to preview this PDF.')
    }
  }

  async function handleDelete(file) {
    setDeletingFileId(file.file_id)
    setError('')
    setSuccessMessage('')
    try {
      await deleteFile(file.file_id)
      setFiles((items) => items.filter((item) => item.file_id !== file.file_id))
      setSuccessMessage(`"${file.filename}" deleted successfully.`)
      await refreshFiles()
    } catch (err) {
      // Avoid offering a stale download if the list refresh also fails.
      setFiles((items) => items.map((item) =>
        !file.is_folder && item.file_id === file.file_id ? { ...item, deletion_pending: true } : item
      ))
      await refreshFiles()
      setError(err.message || 'File deletion failed.')
    } finally {
      setDeletingFileId(null)
    }
  }

  return {
    files, loading, uploadProgress, movingId, downloadingFileId, deletingFileId,
    successMessage, error, refreshFiles, handleUploadFiles,
    handleDownload, handlePreview, handleDelete, handleSave, handleMove,
  }
}
