import { useState } from 'react'
import { Download, Eye, File, FileText, Folder, FolderInput, Image, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { fileKind } from '@/lib/fileView'

const icons = { folder: Folder, image: Image, pdf: FileText, text: FileText, other: File }
const colors = {
  folder: 'text-blue-500 fill-blue-100 dark:fill-blue-950',
  image: 'text-emerald-600 dark:text-emerald-400',
  text: 'text-indigo-500',
  pdf: 'text-red-500',
  other: 'text-muted-foreground',
}

function formatSize(bytes = 0) {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 ** 2) return (bytes / 1024).toFixed(1) + ' KB'
  if (bytes < 1024 ** 3) return (bytes / 1024 ** 2).toFixed(1) + ' MB'
  return (bytes / 1024 ** 3).toFixed(1) + ' GB'
}

function formatType(file, kind) {
  if (file.is_folder) return 'Folder'
  if (kind === 'pdf') return 'PDF'
  const extension = file.filename.match(/\.([a-z0-9]{1,10})$/i)?.[1]
  return (extension || (kind === 'other' ? 'file' : kind)).toUpperCase()
}

function FileActions({ file, kind, busy, onPreview, onDownload, onDelete, onEdit, confirm }) {
  if (file.deletion_pending) {
    return (
      <Button variant="outline" size="sm" disabled={busy} onClick={() => onDelete(file)}>
        {busy ? 'Deleting…' : 'Retry deletion'}
      </Button>
    )
  }

  const preview = { pdf: 'Preview PDF', text: 'Preview text', image: 'Preview image' }[kind]
  return (
    <div className="flex justify-end gap-0.5 text-muted-foreground">
      {preview && (
        <Button variant="ghost" size="icon" title={preview} disabled={busy} onClick={() => onPreview(file)}>
          <Eye />
        </Button>
      )}
      {!file.is_folder && (
        <Button variant="ghost" size="icon" title="Download" disabled={busy} onClick={() => onDownload(file)}>
          <Download />
        </Button>
      )}
      <Button variant="ghost" size="icon" title="Rename" disabled={busy} onClick={() => onEdit('rename', file)}>
        <Pencil />
      </Button>
      <Button variant="ghost" size="icon" title="Move" disabled={busy} onClick={() => onEdit('move', file)}>
        <FolderInput />
      </Button>
      <Button variant="ghost" size="icon" title="Delete" disabled={busy}
        className="hover:text-destructive" onClick={() => confirm(file)}>
        <Trash2 />
      </Button>
    </div>
  )
}

export default function FileTable({
  files, emptyMessage, layout, onOpen, onPreview, onDownload, onDelete, onEdit,
  downloadingFileId, deletingFileId, movingId, drag,
}) {
  const [target, setTarget] = useState(null)
  const grid = layout === 'grid'
  const noun = target?.is_folder ? 'folder' : 'file'

  if (!files.length) {
    return <div className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">{emptyMessage}</div>
  }

  const entries = files.map((file) => {
    const busy = [downloadingFileId, deletingFileId, movingId].includes(file.file_id)
    const dragProps = drag.itemProps(file, busy || Boolean(movingId))
    const kind = fileKind(file)
    const Icon = icons[kind]
    const type = formatType(file, kind)
    const size = file.is_folder ? '—' : formatSize(file.size)
    const date = new Date(file.uploaded_at).toLocaleDateString(undefined, { dateStyle: 'medium' })
    const name = file.is_folder ? (
      <button className="truncate text-left font-medium hover:underline" title={file.filename}
        onClick={() => onOpen(file.file_id)}>{file.filename}</button>
    ) : (
      <span className="truncate font-medium" title={file.filename}>{file.filename}</span>
    )
    const pending = file.deletion_pending || movingId === file.file_id ? (
      <Badge variant="secondary">{file.deletion_pending ? 'Deletion pending' : 'Moving…'}</Badge>
    ) : null
    const actions = (
      <FileActions file={file} kind={kind} confirm={setTarget} busy={busy}
        onPreview={onPreview} onDownload={onDownload} onDelete={onDelete} onEdit={onEdit} />
    )

    if (grid) {
      return (
        <li key={file.file_id} {...dragProps} className="flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-4 text-sm">
          <div className="flex items-center justify-between">
            <Icon className={'size-8 ' + colors[kind]} />
            {pending || <Badge variant="secondary">{type}</Badge>}
          </div>
          <div className="grid gap-1">
            {name}
            <span className="text-xs text-muted-foreground">{file.is_folder ? date : size + ' · ' + date}</span>
          </div>
          <div className="flex justify-end border-t pt-2">{actions}</div>
        </li>
      )
    }

    return (
      <TableRow key={file.file_id} {...dragProps}>
        <TableCell>
          <div className="flex max-w-72 items-center gap-3">
            <Icon className={'size-5 shrink-0 ' + colors[kind]} />
            {name}
            {pending}
          </div>
        </TableCell>
        <TableCell><Badge variant="secondary">{type}</Badge></TableCell>
        <TableCell>{size}</TableCell>
        <TableCell>{date}</TableCell>
        <TableCell className="text-right">{actions}</TableCell>
      </TableRow>
    )
  })

  return (
    <>
      {grid ? (
        <ul aria-label="Files and folders" className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,220px),1fr))] gap-4">
          {entries}
        </ul>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Size</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>{entries}</TableBody>
          </Table>
        </div>
      )}

      <AlertDialog open={Boolean(target)} onOpenChange={(open) => { if (!open) setTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this {noun}?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete <strong className="break-all">{target?.filename}</strong>? This action cannot be undone.
              {target?.is_folder && ' Only empty folders can be deleted.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 text-white hover:bg-red-700"
              onClick={() => { onDelete(target); setTarget(null) }}>
              Delete {noun}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
