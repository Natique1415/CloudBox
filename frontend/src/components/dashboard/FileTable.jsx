
import { useState } from 'react'

import {
    FileText,
    Image,
    FileSpreadsheet,
    File,
    Download,
    Trash2,
    Eye,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog'

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'

function getFileIcon(contentType = '') {
    if (contentType.startsWith('image/')) return Image

    if (
        contentType.includes('spreadsheet') ||
        contentType.includes('excel') ||
        contentType.includes('csv')
    ) {
        return FileSpreadsheet
    }

    if (contentType === 'application/pdf' || contentType.startsWith('text/')) {
        return FileText
    }

    return File
}

function formatFileType(contentType = '') {
    const types = {
        'text/plain': 'TXT',
        'text/html': 'HTML',
        'text/css': 'CSS',
        'text/csv': 'CSV',
        'application/pdf': 'PDF',
        'application/json': 'JSON',
        'application/zip': 'ZIP',
    }

    return (
        types[contentType] ||
        contentType.split('/').pop()?.toUpperCase() ||
        'FILE'
    )
}

function formatSize(bytes = 0) {
    if (bytes < 1024) return `${bytes} B`

    if (bytes < 1024 * 1024) {
        return `${(bytes / 1024).toFixed(1)} KB`
    }

    if (bytes < 1024 * 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    }

    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
}

function formatDate(dateString) {
    if (!dateString) return 'Unknown'

    const date = new Date(dateString)

    if (Number.isNaN(date.getTime())) return 'Unknown'

    return date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    })
}

function isPdfFile(file) {
    return (
        file.content_type === 'application/pdf' ||
        file.filename?.toLowerCase().endsWith('.pdf')
    )
}

function FileTable({
    files = [],
    emptyMessage = 'No files uploaded yet.',
    onPreview,
    onDownload,
    onDelete,
    downloadingFileId,
    deletingFileId,
}) {
    const [fileToDelete, setFileToDelete] = useState(null)

    const handleConfirmDelete = () => {
        if (!fileToDelete) return

        onDelete?.(fileToDelete)
        setFileToDelete(null)
    }

    return (
        <>
            <div className="overflow-x-auto rounded-xl border border-border bg-card text-card-foreground">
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

                    <TableBody>
                        {files.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={5}
                                    className="h-32 text-center text-muted-foreground"
                                >
                                    {emptyMessage}
                                </TableCell>
                            </TableRow>
                        ) : (
                            files.map((file) => {
                                const Icon = getFileIcon(file.content_type)
                                const fileType = formatFileType(file.content_type)
                                const isPdf = isPdfFile(file)

                                const isBusy =
                                    downloadingFileId === file.file_id ||
                                    deletingFileId === file.file_id

                                return (
                                    <TableRow key={file.file_id}>
                                        <TableCell className="font-medium">
                                            <div className="flex items-center gap-3">
                                                <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                                                <span className="max-w-[220px] truncate">
                                                    {file.filename}
                                                </span>
                                                {file.deletion_pending && (
                                                    <Badge variant="secondary">Deletion pending</Badge>
                                                )}
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <Badge variant="secondary">
                                                {fileType}
                                            </Badge>
                                        </TableCell>

                                        <TableCell>
                                            {formatSize(file.size)}
                                        </TableCell>

                                        <TableCell>
                                            {formatDate(file.uploaded_at)}
                                        </TableCell>

                                        <TableCell className="text-right">
                                            {file.deletion_pending ? (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={isBusy}
                                                    onClick={() => onDelete(file)}
                                                >
                                                    {isBusy ? 'Deleting…' : 'Retry deletion'}
                                                </Button>
                                            ) : (
                                                <div className="flex justify-end gap-1">
                                                    {isPdf && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            title="Preview PDF"
                                                            className="text-muted-foreground hover:bg-blue-100 hover:text-blue-600 dark:hover:bg-blue-950"
                                                            disabled={isBusy}
                                                            onClick={() => onPreview?.(file)}
                                                        >
                                                            <Eye className="h-4 w-4" />
                                                        </Button>
                                                    )}

                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        title="Download"
                                                        className="text-muted-foreground hover:bg-blue-100 hover:text-blue-600 dark:hover:bg-blue-950"
                                                        disabled={isBusy}
                                                        onClick={() => onDownload?.(file)}
                                                    >
                                                        <Download className="h-4 w-4" />
                                                    </Button>

                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        title="Delete"
                                                        className="text-muted-foreground hover:bg-red-100 hover:text-red-600 dark:hover:bg-red-950"
                                                        disabled={isBusy}
                                                        onClick={() => setFileToDelete(file)}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                )
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            <AlertDialog
                open={Boolean(fileToDelete)}
                onOpenChange={(open) => {
                    if (!open) setFileToDelete(null)
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Delete this file?
                        </AlertDialogTitle>

                        <AlertDialogDescription>
                            Are you sure you want to delete{' '}
                            <span className="font-semibold text-foreground">
                                {fileToDelete?.filename}
                            </span>
                            ? This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>

                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            Cancel
                        </AlertDialogCancel>

                        <AlertDialogAction
                            className="bg-red-600 text-white hover:bg-red-700"
                            onClick={handleConfirmDelete}
                        >
                            Delete file
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}

export default FileTable
