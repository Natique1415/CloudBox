const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

export async function listFiles(signal) {
  const response = await fetch(`${API_URL}/files`, { signal })
  if (!response.ok) throw new Error('Failed to fetch files')

  const data = await response.json()
  return data.files || []
}

export function uploadFile(file, onProgress, parentId) {
  // XMLHttpRequest exposes browser upload progress for multipart requests.
  return new Promise((resolve, reject) => {
    const body = new FormData()
    body.append('file', file)
    if (parentId) body.append('parent_id', parentId)

    const request = new XMLHttpRequest()
    request.open('POST', `${API_URL}/files/upload`)
    request.responseType = 'json'
    request.upload.onprogress = ({ lengthComputable, loaded, total }) => {
      onProgress(lengthComputable && total > 0 ? Math.floor(loaded * 100 / total) : null)
    }
    // The API still needs to finish saving the file and metadata.
    request.upload.onload = () => onProgress(100)
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        resolve()
      } else {
        reject(new Error(request.response?.detail || 'Upload failed'))
      }
    }
    request.onerror = () => reject(new Error('Could not reach the server'))
    request.onabort = () => reject(new Error('Upload canceled'))
    request.send(body)
  })
}

export async function deleteFile(fileId) {
  const response = await fetch(`${API_URL}/files/${fileId}`, { method: 'DELETE' })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.detail || 'Failed to delete file')
  }
}

export async function saveItem(fileId, changes) {
  const path = fileId ? `/files/${fileId}` : '/folders'
  const response = await fetch(`${API_URL}${path}`, {
    method: fileId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(changes),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(typeof data.detail === 'string' ? data.detail : 'Could not save changes.')
  }
  return response.json()
}

export async function fetchFileBlob(fileId, errorMessage, signal) {
  const url = `${API_URL}/files/${fileId}/download`
  const response = signal ? await fetch(url, { signal }) : await fetch(url)
  if (!response.ok) throw new Error(errorMessage)
  return response.blob()
}

export async function downloadFile(file) {
  const blob = await fetchFileBlob(file.file_id, 'Failed to download file')
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = file.filename

  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export async function previewPdf(file) {
  // Open the tab during the click so the browser allows the popup.
  const tab = window.open('', '_blank')
  if (!tab) throw new Error('Please allow pop-ups to preview PDF files.')

  try {
    tab.document.title = `Loading ${file.filename}...`
    tab.document.body.innerHTML =
      '<p style="font-family: sans-serif; padding: 24px;">Loading PDF...</p>'

    const blob = await fetchFileBlob(file.file_id, 'Failed to load PDF')
    const pdf = new Blob([blob], { type: 'application/pdf' })
    const url = URL.createObjectURL(pdf)
    tab.location.href = url
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (error) {
    if (!tab.closed) tab.close()
    throw error
  }
}
