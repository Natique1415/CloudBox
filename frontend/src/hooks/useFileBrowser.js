import { useMemo, useState } from 'react'
import { folderPath, visibleItems } from '@/lib/fileView'

export default function useFileBrowser(files) {
  const [activeView, setActiveView] = useState('all')
  const [folderId, setFolderId] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [sort, setSort] = useState('default')
  const [layout, setLayout] = useState(() => localStorage.getItem('cloudbox-layout') === 'grid' ? 'grid' : 'list')
  const recent = activeView === 'recent'
  const folders = useMemo(() => new Map(
    files.filter((item) => item.is_folder).map((item) => [item.file_id, item])
  ), [files])
  const parentId = folders.has(folderId) ? folderId : null
  const items = useMemo(() => visibleItems(files, { parentId, recent, search, filter, sort }),
    [files, parentId, recent, search, filter, sort])

  function openFolder(id) {
    setFolderId(id)
    setSearch('')
    setFilter('all')
  }

  function navigate(view) {
    openFolder(null)
    setActiveView(view)
    setSort(view === 'recent' ? 'newest' : 'default')
  }

  function changeLayout(mode) {
    setLayout(mode)
    localStorage.setItem('cloudbox-layout', mode)
  }

  const noun = items.some((item) => item.is_folder) ? 'item' : 'file'
  const count = items.length + ' ' + noun + (items.length === 1 ? '' : 's')
  const emptyMessage = search.trim() ? 'No files match your search.'
    : filter !== 'all' ? 'No items match this filter.'
    : recent ? 'No recent files.'
    : parentId ? 'This folder is empty.' : 'No files uploaded yet.'

  return {
    activeView, navigate, search, setSearch, folders, parentId, openFolder, items, layout, emptyMessage,
    toolbar: {
      recent, count, path: folderPath(folders, parentId), onOpen: openFolder,
      filter, onFilter: setFilter, sort, onSort: setSort, layout, onLayout: changeLayout,
    },
  }
}
