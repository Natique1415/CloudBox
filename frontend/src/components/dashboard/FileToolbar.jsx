import { ChevronRight, LayoutGrid, List } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { sorts } from '@/lib/fileView'

const types = {
  all: 'All types', folder: 'Folders', image: 'Images', pdf: 'PDFs', text: 'Text', other: 'Other',
}

const selectStyle = 'h-8 rounded-lg border bg-background px-2 text-sm'

export default function FileToolbar({
  path, onOpen, destinationProps, recent, count, loading, filter, onFilter, sort, onSort, layout, onLayout,
}) {
  return (
    <>
      {path.length > 0 && (
        <nav aria-label="Folder path" className="mb-4 flex flex-wrap items-center gap-1 text-sm">
          <button {...destinationProps(null)} className="rounded px-1 py-0.5 text-blue-600 hover:underline dark:text-blue-400" onClick={() => onOpen(null)}>
            All files
          </button>
          {path.map((folder, index) => (
            <span key={folder.file_id} className="flex min-w-0 items-center gap-1">
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              {index === path.length - 1 ? (
                <span className="truncate font-medium" aria-current="page">{folder.filename}</span>
              ) : (
                <button {...destinationProps(folder.file_id)} className="truncate rounded px-1 py-0.5 text-blue-600 hover:underline dark:text-blue-400"
                  onClick={() => onOpen(folder.file_id)}>{folder.filename}</button>
              )}
            </span>
          ))}
        </nav>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="mr-auto text-sm text-muted-foreground">
          {loading ? 'Loading files...' : count}
        </span>
        <select aria-label="Filter by type" className={selectStyle} value={filter}
          onChange={(event) => onFilter(event.target.value)}>
          {Object.entries(types).map(([value, label]) =>
            recent && value === 'folder' ? null : <option key={value} value={value}>{label}</option>
          )}
        </select>
        <select aria-label="Sort by" className={selectStyle} value={sort}
          onChange={(event) => onSort(event.target.value)}>
          {Object.entries(sorts).map(([value, label]) =>
            recent && value === 'default' ? null : <option key={value} value={value}>{label}</option>
          )}
        </select>
        <div className="flex gap-0.5 rounded-lg border p-0.5" role="group" aria-label="Layout">
          {['list', 'grid'].map((mode) => (
            <Button key={mode} size="icon-xs" variant={layout === mode ? 'secondary' : 'ghost'}
              title={mode === 'list' ? 'List view' : 'Grid view'} aria-pressed={layout === mode}
              onClick={() => onLayout(mode)}>
              {mode === 'list' ? <List /> : <LayoutGrid />}
            </Button>
          ))}
        </div>
      </div>
    </>
  )
}
