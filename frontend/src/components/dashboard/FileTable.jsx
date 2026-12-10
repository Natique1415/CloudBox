
import { FileText, Image, FileSpreadsheet, Download, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'

const files = [
    {
        name: 'Project Report.pdf',
        type: 'PDF',
        size: '2.4 MB',
        date: 'Dec 10, 2026',
        icon: FileText,
    },
    {
        name: 'Profile Photo.png',
        type: 'Image',
        size: '1.2 MB',
        date: 'Dec 9, 2026',
        icon: Image,
    },
    {
        name: 'Expenses.xlsx',
        type: 'Spreadsheet',
        size: '840 KB',
        date: 'Dec 8, 2026',
        icon: FileSpreadsheet,
    },
]

function FileTable() {
    return (
        <div className="overflow-x-auto rounded-xl border bg-white">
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
                    {files.map((file) => {
                        const Icon = file.icon

                        return (
                            <TableRow key={file.name}>
                                <TableCell className="font-medium">
                                    <div className="flex items-center gap-3">
                                        <Icon className="h-5 w-5 text-gray-500" />
                                        {file.name}
                                    </div>
                                </TableCell>

                                <TableCell>
                                    <Badge variant="secondary">{file.type}</Badge>
                                </TableCell>

                                <TableCell>{file.size}</TableCell>
                                <TableCell>{file.date}</TableCell>

                                <TableCell>
                                    <div className="flex justify-end gap-1">
                                        <Button variant="ghost" size="icon" title="Download">
                                            <Download className="h-4 w-4" />
                                        </Button>
                                        <Button variant="ghost" size="icon" title="Delete">
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        )
                    })}
                </TableBody>
            </Table>
        </div>
    )
}

export default FileTable
