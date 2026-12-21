import { useState } from 'react'
import { Dialog, DialogContent, DialogFooter, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { folderPath } from '@/lib/fileView'

export default function ItemDialog({ action, item, folders, parentId, onClose, onSave }) {
  const moving = action === 'move'
  const creating = action === 'create'
  const kind = creating || item.is_folder ? 'folder' : 'file'
  const title = creating ? 'New folder' : (moving ? 'Move ' : 'Rename ') + kind
  const [name, setName] = useState(item?.filename ?? '')
  const [destination, setDestination] = useState(item?.parent_id ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const options = moving ? Array.from(folders.keys())
    .map((id) => ({ id, path: folderPath(folders, id) }))
    .filter(({ path }) => !path.some((folder) => folder.file_id === item.file_id))
    .map(({ id, path }) => ({ id, label: path.map((folder) => folder.filename).join(' / ') }))
    .sort((a, b) => a.label.localeCompare(b.label)) : []

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    try {
      if (creating) await onSave(null, { name: name.trim(), parent_id: parentId })
      else if (moving) await onSave(item.file_id, { parent_id: destination || null })
      else await onSave(item.file_id, { filename: name.trim() })
      onClose()
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent showCloseButton={!saving}>
        <DialogTitle>{title}</DialogTitle>
        <form onSubmit={submit} className="grid min-w-0 gap-4">
          {moving ? (
            <>
              <p className="truncate text-muted-foreground">{item.filename}</p>
              <label className="grid min-w-0 gap-2">
                Destination
                <select value={destination} onChange={(event) => setDestination(event.target.value)}
                  className="h-9 w-full rounded-lg border bg-background px-2">
                  <option value="">All files</option>
                  {options.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
            </>
          ) : (
            <label className="grid gap-2">
              {kind === 'folder' ? 'Folder name' : 'File name'}
              <Input value={name} required maxLength={255} onChange={(event) => setName(event.target.value)} />
            </label>
          )}
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit"
              disabled={saving || (moving ? destination === (item.parent_id ?? '') : !name.trim())}>
              {saving ? 'Saving…' : creating ? 'Create folder' : moving ? 'Move here' : 'Rename'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
