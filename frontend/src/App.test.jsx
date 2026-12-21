import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import '@testing-library/jest-dom/vitest'
import App from './App'

const pdf = {
  file_id: 'id-1', filename: 'Report.pdf', content_type: 'application/pdf',
  size: 2048, uploaded_at: '2026-01-01T10:00:00Z',
}
const notes = {
  file_id: 'id-2', filename: 'Notes.txt', content_type: 'text/plain',
  size: 64, uploaded_at: '2026-02-01T10:00:00Z',
}

function fileList(...files) {
  return Response.json({ count: files.length, files })
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn())
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  document.documentElement.classList.remove('dark')
})

test('loads filenames, sizes and PDF actions from the API', async () => {
  fetch.mockResolvedValueOnce(fileList(pdf, notes))
  render(<App />)
  expect(screen.getByText('Loading your files...')).toBeInTheDocument()
  const row = await screen.findByRole('row', { name: /Report.pdf/ })
  expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/files$/), expect.anything())
  expect(row).toHaveTextContent('2.0 KB')
  expect(within(row).getByTitle('Preview PDF')).toBeEnabled()
  expect(screen.getAllByTitle('Preview PDF')).toHaveLength(1)
  expect(screen.getByText('2 files')).toBeInTheDocument()
})

test('search ignores case and spaces and distinguishes no matches from an empty drive', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList(pdf, notes))
  render(<App />)
  await screen.findByText(notes.filename)
  const search = screen.getByRole('textbox')
  await user.type(search, ' REPORT ')
  expect(screen.getByText(pdf.filename)).toBeInTheDocument()
  expect(screen.queryByText(notes.filename)).not.toBeInTheDocument()
  await user.type(search, 'xyz')
  expect(screen.getByText('No files match your search.')).toBeInTheDocument()
  await user.clear(search)
  expect(screen.getByText('2 files')).toBeInTheDocument()
})

test('Recent shows newest first without reordering All files', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList(pdf, notes))
  render(<App />)
  await screen.findByText(pdf.filename)
  await user.click(screen.getByRole('button', { name: 'Recent' }))
  expect(screen.getAllByRole('row')[1]).toHaveTextContent(notes.filename)
  await user.click(screen.getByRole('button', { name: 'All files' }))
  expect(screen.getAllByRole('row')[1]).toHaveTextContent(pdf.filename)
})

test('a failed list request can be retried from the error banner', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(fileList())
  render(<App />)
  await screen.findByText('Failed to fetch files')
  await user.click(screen.getByRole('button', { name: 'Refresh list' }))
  await screen.findByText('No files uploaded yet.')
  expect(screen.queryByText('Failed to fetch files')).not.toBeInTheDocument()
})

test('theme preference survives remounting the dashboard', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList()).mockResolvedValueOnce(fileList())
  const view = render(<App />)
  await screen.findByText('No files uploaded yet.')
  await user.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
  expect(localStorage.getItem('cloudbox-theme')).toBe('dark')
  view.unmount()
  document.documentElement.classList.remove('dark')
  render(<App />)
  await screen.findByText('No files uploaded yet.')
  expect(document.documentElement).toHaveClass('dark')
})

test('cancel keeps the file and confirmation deletes by file ID and refreshes the list', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList(pdf))
    .mockResolvedValueOnce(Response.json({ file_id: pdf.file_id }))
    .mockResolvedValueOnce(fileList())
  render(<App />)
  await user.click(await screen.findByTitle('Delete'))
  expect(screen.getByRole('alertdialog')).toHaveTextContent(pdf.filename)
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(fetch).toHaveBeenCalledTimes(1)
  await user.click(screen.getByTitle('Delete'))
  await user.click(screen.getByRole('button', { name: 'Delete file' }))
  await screen.findByText('No files uploaded yet.')
  expect(fetch).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/files\/id-1$/), { method: 'DELETE' })
  expect(fetch).toHaveBeenCalledTimes(3)
})

test('pending deletion replaces preview and download with a working retry action', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList({ ...pdf, deletion_pending: true }))
    .mockResolvedValueOnce(Response.json({ file_id: pdf.file_id }))
    .mockResolvedValueOnce(fileList())
  render(<App />)
  await screen.findByText('Deletion pending')
  expect(screen.queryByTitle('Download')).not.toBeInTheDocument()
  expect(screen.queryByTitle('Preview PDF')).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Retry deletion' }))
  await screen.findByText('No files uploaded yet.')
  expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/files\/id-1$/), { method: 'DELETE' })
})

test('a failed delete and failed refresh do not leave a broken download link', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList(pdf))
    .mockResolvedValueOnce(Response.json({ detail: 'Cleanup pending' }, { status: 503 }))
    .mockRejectedValueOnce(new Error('Offline'))
  render(<App />)
  await user.click(await screen.findByTitle('Delete'))
  await user.click(screen.getByRole('button', { name: 'Delete file' }))
  await screen.findByText('Cleanup pending')
  expect(screen.getByRole('button', { name: 'Retry deletion' })).toBeEnabled()
  expect(screen.queryByTitle('Download')).not.toBeInTheDocument()
})

// Keep the real FormData and upload callbacks, but control the browser's network events.
function interceptUploads() {
  const requests = []
  vi.spyOn(XMLHttpRequest.prototype, 'send').mockImplementation(function (body) {
    requests.push({
      file: body.get('file'),
      parentId: body.get('parent_id'),
      progress: (loaded, total) => this.upload.onprogress({ loaded, total, lengthComputable: true }),
      finishTransfer: () => this.upload.onload(),
      respond: (status, detail) => {
        Object.defineProperties(this, {
          status: { value: status },
          response: { value: { detail } },
        })
        this.onload()
      },
    })
  })
  return requests
}

test('batch upload shows transfer and saving stages and continues after a failed file', async () => {
  const user = userEvent.setup()
  const requests = interceptUploads()
  fetch.mockResolvedValueOnce(fileList()).mockResolvedValueOnce(fileList(notes))
  const { container } = render(<App />)
  await screen.findByText('No files uploaded yet.')
  const input = container.querySelector('input[type=file]')
  await user.upload(input, [new File(['a'], pdf.filename), new File(['b'], notes.filename)])

  expect(requests).toHaveLength(1)
  expect(requests[0].file.name).toBe(pdf.filename)
  expect(screen.getByRole('status')).toHaveTextContent('File 1 of 2')
  expect(screen.getByRole('button', { name: /Uploading/ })).toBeDisabled()
  act(() => requests[0].progress(3, 8))
  expect(screen.getByRole('progressbar')).toHaveValue(37)
  act(() => requests[0].finishTransfer())
  expect(screen.getByRole('status')).toHaveTextContent('Saving to CloudBox')
  expect(screen.queryByText(/uploaded successfully/)).not.toBeInTheDocument()

  await act(async () => requests[0].respond(500, 'Storage failure'))
  expect(requests[1].file.name).toBe(notes.filename)
  expect(screen.getByRole('status')).toHaveTextContent('File 2 of 2')
  expect(screen.getByRole('progressbar')).toHaveValue(0)
  await act(async () => requests[1].respond(200))
  await screen.findByText(notes.filename)
  expect(screen.getByText(/Report.pdf: Storage failure/)).toBeInTheDocument()
  expect(screen.getByText(/Notes.txt.*uploaded successfully/)).toBeInTheDocument()
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  expect(input.value).toBe('')
})

test('dragging across nested elements keeps the overlay until the file is dropped', async () => {
  const requests = interceptUploads()
  fetch.mockResolvedValueOnce(fileList()).mockResolvedValueOnce(fileList(pdf))
  render(<App />)
  await screen.findByText('No files uploaded yet.')
  const main = screen.getByRole('main')
  const heading = screen.getByRole('heading', { name: 'All files' })
  const drag = { dataTransfer: { types: ['Files'], files: [new File(['a'], pdf.filename)] } }
  fireEvent.dragEnter(main, drag)
  fireEvent.dragEnter(heading, drag)
  fireEvent.dragLeave(heading, drag)
  expect(screen.getByText('Drop files to upload')).toBeInTheDocument()
  fireEvent.drop(main, drag)
  expect(screen.queryByText('Drop files to upload')).not.toBeInTheDocument()
  expect(requests[0].file.name).toBe(pdf.filename)
  await act(async () => requests[0].respond(200))
  await screen.findByText(pdf.filename)
})

test('download uses the file ID for the request and original filename for the browser', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList(pdf)).mockResolvedValueOnce(new Response('pdf contents'))
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const revoke = vi.fn()
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = () => 'blob:report'
    static revokeObjectURL = revoke
  })
  render(<App />)
  await user.click(await screen.findByTitle('Download'))
  await waitFor(() => expect(click).toHaveBeenCalledOnce())
  expect(fetch).toHaveBeenLastCalledWith(expect.stringMatching(/\/files\/id-1\/download$/))
  expect(click.mock.contexts[0].download).toBe(pdf.filename)
  expect(revoke).toHaveBeenCalledWith('blob:report')
})

test('a blocked PDF popup explains how to enable previews', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList(pdf))
  vi.spyOn(window, 'open').mockReturnValue(null)
  render(<App />)
  await user.click(await screen.findByTitle('Preview PDF'))
  await screen.findByText(/Please allow pop-ups/)
  expect(fetch).toHaveBeenCalledTimes(1)
})

const folder = { file_id: 'class', filename: 'Class', is_folder: true, uploaded_at: pdf.uploaded_at }

function startDrag(element) {
  const data = new Map()
  const dataTransfer = {
    setData: (type, value) => data.set(type, value),
    getData: (type) => data.get(type) ?? '',
    get types() { return [...data.keys()] },
  }
  fireEvent.dragStart(element, { dataTransfer })
  return { dataTransfer }
}

test.each(['list', 'grid'])('dragging a file onto a folder moves it in %s view', async (layout) => {
  const user = userEvent.setup()
  localStorage.setItem('cloudbox-layout', layout)
  const requests = interceptUploads()
  fetch.mockResolvedValueOnce(fileList(folder, notes))
    .mockResolvedValueOnce(Response.json({ ...notes, parent_id: folder.file_id }))
  render(<App />)
  const file = await screen.findByText(notes.filename)
  const destination = screen.getByRole('button', { name: 'Class' })
  const drag = startDrag(file)
  fireEvent.dragEnter(destination, drag)
  fireEvent.dragOver(destination, drag)
  expect(drag.dataTransfer.dropEffect).toBe('move')
  expect(destination.closest('tr, li')).toHaveAttribute('data-drop-target')
  expect(screen.queryByText('Drop files to upload')).not.toBeInTheDocument()
  fireEvent.drop(destination, drag)
  await waitFor(() => expect(file).not.toBeInTheDocument())
  expect(requests).toHaveLength(0)
  expect(fetch).toHaveBeenLastCalledWith(expect.stringMatching(/\/files\/id-2$/), expect.objectContaining({
    method: 'PATCH', body: JSON.stringify({ parent_id: folder.file_id }),
  }))
  await user.click(destination)
  expect(screen.getByText(notes.filename)).toBeInTheDocument()
})

test('dropping on the root breadcrumb moves a nested file back to All files', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList(folder, { ...notes, parent_id: folder.file_id }))
    .mockResolvedValueOnce(Response.json({ ...notes, parent_id: null }))
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Class' }))
  const root = within(screen.getByRole('navigation', { name: 'Folder path' }))
    .getByRole('button', { name: 'All files' })
  const drag = startDrag(screen.getByText(notes.filename))
  fireEvent.dragOver(root, drag)
  fireEvent.drop(root, drag)
  await screen.findByText('This folder is empty.')
  expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({ parent_id: null })
  await user.click(root)
  expect(screen.getByText(notes.filename)).toBeInTheDocument()
})

test('folders can move into siblings but a pending deletion cannot be dragged', async () => {
  const lab = { ...folder, file_id: 'lab', filename: 'Lab' }
  fetch.mockResolvedValueOnce(fileList(folder, lab, { ...pdf, deletion_pending: true }))
    .mockResolvedValueOnce(Response.json({ ...lab, parent_id: folder.file_id }))
  render(<App />)
  const file = await screen.findByRole('row', { name: /Report.pdf/ })
  expect(file.draggable).toBe(false)
  const source = screen.getByRole('row', { name: /Lab/ })
  const destination = screen.getByRole('row', { name: /Class/ })
  const drag = startDrag(source)
  fireEvent.dragOver(destination, drag)
  fireEvent.drop(destination, drag)
  await waitFor(() => expect(source).not.toBeInTheDocument())
  expect(fetch).toHaveBeenLastCalledWith(expect.stringMatching(/\/files\/lab$/), expect.objectContaining({
    method: 'PATCH', body: JSON.stringify({ parent_id: 'class' }),
  }))
})

test('cancel and self-drop make no requests, and a failed move leaves the item in place', async () => {
  fetch.mockResolvedValueOnce(fileList(folder, notes))
    .mockResolvedValueOnce(Response.json({ detail: 'Folder unavailable' }, { status: 409 }))
  render(<App />)
  const destination = await screen.findByRole('button', { name: 'Class' })
  const self = startDrag(destination)
  fireEvent.drop(destination, self)
  fireEvent.dragEnd(destination, self)
  const file = screen.getByText(notes.filename)
  const cancel = startDrag(file)
  fireEvent.dragOver(destination, cancel)
  fireEvent.dragEnd(file, cancel)
  expect(destination.closest('tr')).not.toHaveAttribute('data-drop-target')
  expect(fetch).toHaveBeenCalledTimes(1)
  const drag = startDrag(file)
  fireEvent.dragOver(destination, drag)
  fireEvent.drop(destination, drag)
  await screen.findByText('Folder unavailable')
  expect(file).toBeInTheDocument()
  expect(file.closest('tr')).toHaveAttribute('draggable', 'true')
})

test('creates a subfolder, uploads into it and navigates back with breadcrumbs', async () => {
  const user = userEvent.setup()
  const requests = interceptUploads()
  const sub = { ...folder, file_id: 'lab', filename: 'Lab', parent_id: folder.file_id }
  fetch.mockResolvedValueOnce(fileList(folder))
    .mockResolvedValueOnce(Response.json(sub, { status: 201 }))
    .mockResolvedValueOnce(fileList(folder, sub, { ...pdf, parent_id: sub.file_id }))
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Class' }))
  await user.click(screen.getByRole('button', { name: 'New folder' }))
  await user.type(screen.getByLabelText('Folder name'), 'Lab')
  await user.click(screen.getByRole('button', { name: 'Create folder' }))
  expect(fetch).toHaveBeenLastCalledWith(expect.stringMatching(/\/folders$/), expect.objectContaining({
    method: 'POST', body: JSON.stringify({ name: 'Lab', parent_id: 'class' }),
  }))
  await user.click(await screen.findByRole('button', { name: 'Lab' }))
  fireEvent.drop(screen.getByRole('main'), {
    dataTransfer: { types: ['Files'], files: [new File(['pdf'], pdf.filename)] },
  })
  expect(requests[0].parentId).toBe('lab')
  await act(async () => requests[0].respond(200))
  await screen.findByText(pdf.filename)
  const path = screen.getByRole('navigation', { name: 'Folder path' })
  await user.click(within(path).getByRole('button', { name: 'Class' }))
  expect(screen.queryByText(pdf.filename)).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Lab' })).toBeInTheDocument()
})

test('renames a file and moves it from the grid into an existing folder', async () => {
  const user = userEvent.setup()
  const renamed = { ...notes, filename: 'Week 1.txt' }
  fetch.mockResolvedValueOnce(fileList(folder, notes))
    .mockResolvedValueOnce(Response.json(renamed))
    .mockResolvedValueOnce(Response.json({ ...renamed, parent_id: 'class' }))
  render(<App />)
  await screen.findByText(notes.filename)
  await user.click(screen.getByTitle('Grid view'))
  const grid = screen.getByRole('list', { name: 'Files and folders' })
  const fileCard = within(grid).getAllByRole('listitem')[1]
  await user.click(within(fileCard).getByTitle('Rename'))
  const input = screen.getByLabelText('File name')
  await user.clear(input)
  await user.type(input, renamed.filename)
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Rename' }))
  expect(fetch).toHaveBeenLastCalledWith(expect.stringMatching(/\/files\/id-2$/), expect.objectContaining({
    method: 'PATCH', body: JSON.stringify({ filename: renamed.filename }),
  }))
  await within(fileCard).findByText(renamed.filename)
  await user.click(within(fileCard).getByTitle('Move'))
  await user.selectOptions(screen.getByLabelText('Destination'), 'class')
  await user.click(screen.getByRole('button', { name: 'Move here' }))
  expect(JSON.parse(fetch.mock.calls[2][1].body)).toEqual({ parent_id: 'class' })
  expect(screen.queryByText(renamed.filename)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Class' }))
  expect(screen.getByText(renamed.filename)).toBeInTheDocument()
})

test('sorts by size and name and keeps the filter when switching views', async () => {
  const user = userEvent.setup()
  fetch.mockResolvedValueOnce(fileList(pdf, notes))
  render(<App />)
  await screen.findByText(notes.filename)
  const sort = screen.getByLabelText('Sort by')
  await user.selectOptions(sort, 'name')
  expect(screen.getAllByRole('row')[1]).toHaveTextContent(notes.filename)
  await user.selectOptions(sort, 'largest')
  expect(screen.getAllByRole('row')[1]).toHaveTextContent(pdf.filename)
  await user.selectOptions(screen.getByLabelText('Filter by type'), 'text')
  await user.click(screen.getByTitle('Grid view'))
  expect(screen.queryByText(pdf.filename)).not.toBeInTheDocument()
  expect(screen.getByText(notes.filename)).toBeInTheDocument()
  expect(localStorage.getItem('cloudbox-layout')).toBe('grid')
  await user.click(screen.getByTitle('List view'))
  expect(screen.getAllByRole('row')).toHaveLength(2)
})

test('text previews show markup literally', async () => {
  const user = userEvent.setup()
  const text = '<strong>Study notes</strong>'
  fetch.mockResolvedValueOnce(fileList(notes)).mockResolvedValueOnce(new Response(text))
  render(<App />)
  await user.click(await screen.findByTitle('Preview text'))
  expect(await screen.findByText(text)).toBeInTheDocument()
  expect(screen.getByRole('dialog').querySelector('strong')).toBeNull()
})

test('image preview releases its object URL on close', async () => {
  const user = userEvent.setup()
  const image = { ...notes, filename: 'Lab.png', content_type: 'image/png' }
  const revoke = vi.fn()
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = () => 'blob:lab'
    static revokeObjectURL = revoke
  })
  fetch.mockResolvedValueOnce(fileList(image)).mockResolvedValueOnce(new Response('image'))
  render(<App />)
  await user.click(await screen.findByTitle('Preview image'))
  expect(await screen.findByRole('img', { name: 'Lab.png' })).toHaveAttribute('src', 'blob:lab')
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(revoke).toHaveBeenCalledWith('blob:lab')
})
