import { useState } from 'react'
import { folderPath } from '@/lib/fileView'

// Use a private drag type so desktop files still go to FileDropZone.
const itemType = 'application/x-cloudbox-item'

export default function useItemDrag(folders, move) {
  const [source, setSource] = useState(null)
  // null is the root folder, undefined means no target.
  const [hovered, setHovered] = useState()

  function reset() {
    setSource(null)
    setHovered(undefined)
  }

  function itemProps(item, disabled) {
    if (disabled || item.deletion_pending) return {}
    return {
      ...(item.is_folder ? destinationProps(item.file_id) : {}),
      draggable: true,
      'data-dragging': source?.file_id === item.file_id || undefined,
      onDragStart(event) {
        event.dataTransfer.setData(itemType, item.file_id)
        event.dataTransfer.effectAllowed = 'move'
        setSource(item)
      },
      onDragEnd: reset,
    }
  }

  function destinationProps(id) {
    if (!source || (source.parent_id ?? null) === id) return {}
    if (source.is_folder && folderPath(folders, id).some((f) => f.file_id === source.file_id)) return {}

    function allowMove(event) {
      if (!Array.from(event.dataTransfer.types).includes(itemType)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      setHovered(id)
    }

    return {
      'data-drop-target': hovered === id || undefined,
      onDragEnter: allowMove,
      onDragOver: allowMove,
      onDragLeave(event) {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return
        setHovered((current) => current === id ? undefined : current)
      },
      onDrop(event) {
        if (event.dataTransfer.getData(itemType) !== source.file_id) return
        event.preventDefault()
        event.stopPropagation()
        reset()
        move(source.file_id, id)
      },
    }
  }

  return { itemProps, destinationProps, dragging: Boolean(source) }
}
