export function fileKind(file) {
  if (file.is_folder) return 'folder'
  const type = (file.content_type || '').split(';')[0].toLowerCase()
  if (type === 'application/pdf') return 'pdf'
  if (type.startsWith('image/')) return 'image'
  if (type.startsWith('text/') || ['application/json', 'application/xml'].includes(type)) return 'text'
  if (!type || type === 'application/octet-stream') {
    const name = file.filename.toLowerCase()
    if (name.endsWith('.pdf')) return 'pdf'
    if (/\.(png|jpe?g|webp|gif|bmp|avif|svg)$/.test(name)) return 'image'
    if (/\.(txt|csv|md|json|log|xml|html|css|js)$/.test(name)) return 'text'
  }
  return 'other'
}

export function folderPath(folders, id) {
  const path = []
  const visited = new Set()
  while (folders.has(id) && !visited.has(id)) {
    visited.add(id)
    const folder = folders.get(id)
    path.unshift(folder)
    id = folder.parent_id
  }
  return path
}

export const sorts = {
  default: 'Default order',
  newest: 'Newest first',
  oldest: 'Oldest first',
  name: 'Name A–Z',
  reverse: 'Name Z–A',
  largest: 'Largest first',
  smallest: 'Smallest first',
}

const byName = (a, b) => a.filename.localeCompare(b.filename, undefined, {
  numeric: true, sensitivity: 'base',
})
const date = (item) => Date.parse(item.uploaded_at) || 0
const comparisons = {
  newest: (a, b) => date(b) - date(a),
  oldest: (a, b) => date(a) - date(b),
  name: byName,
  reverse: (a, b) => byName(b, a),
  largest: (a, b) => (b.size || 0) - (a.size || 0),
  smallest: (a, b) => (a.size || 0) - (b.size || 0),
}

export function visibleItems(files, { parentId, recent, search, filter, sort }) {
  const query = search.trim().toLowerCase()
  const items = files.filter((item) => {
    if (recent ? item.is_folder : (item.parent_id ?? null) !== parentId) return false
    if (filter !== 'all' && fileKind(item) !== filter) return false
    return item.filename.toLowerCase().includes(query)
  })
  const compare = comparisons[sort]
  return items.sort((a, b) => {
    if (Boolean(a.is_folder) !== Boolean(b.is_folder)) return a.is_folder ? -1 : 1
    return compare ? compare(a, b) : 0
  })
}
