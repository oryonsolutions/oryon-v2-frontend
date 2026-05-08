import { useCallback, useState, useEffect } from 'react'
import { Plus, Search, Pencil, Trash2, Copy, MoreVertical } from 'lucide-react'
import axios from 'axios'
import { SectionHeader } from '../SectionHeader'
import { Input } from '@/components/ui/Input'
import { ConfirmModal } from '@/components/ui/Modal'
import { QuickReplyModal } from '../modals/QuickReplyModal'
import { ToastContainer } from '@/components/ui/Toast'
import { useToast } from '@/hooks/useToast'
import { useContextMenu } from '@/hooks/useContextMenu'
import { useContextMenuCtx, type ContextMenuEntry } from '@/components/ui/ContextMenu'
import { formatRelativeTime } from '@/lib/utils'
import type { CannedResponse } from '@/types'

// ── Desktop row (table) ──────────────────────────────────────────────────────

function QuickReplyRow({
  response,
  onEdit,
  onDelete,
}: {
  response: CannedResponse
  onEdit: (r: CannedResponse) => void
  onDelete: (r: CannedResponse) => void
}) {
  const buildContextMenu = useCallback((): ContextMenuEntry[] => [
    { label: 'Editar', icon: Pencil, onClick: () => onEdit(response) },
    {
      label: 'Copiar atalho',
      icon: Copy,
      onClick: () => navigator.clipboard.writeText(`/${response.shortcut}`).catch(() => {}),
    },
    {
      label: 'Copiar conteúdo',
      icon: Copy,
      onClick: () => navigator.clipboard.writeText(response.body).catch(() => {}),
    },
    { separator: true },
    { label: 'Excluir', icon: Trash2, danger: true, onClick: () => onDelete(response) },
  ], [response, onEdit, onDelete])
  const { onContextMenu } = useContextMenu(buildContextMenu)

  return (
    <tr onContextMenu={onContextMenu} className="hover:bg-surface-800/50 transition-colors">
      <td className="px-5 py-4">
        <code className="text-xs font-mono text-brand-300 bg-brand-900/20 px-2 py-1 rounded-lg">
          {response.shortcut}
        </code>
      </td>
      <td className="px-5 py-4">
        <p className="text-sm font-medium text-surface-100">{response.title}</p>
      </td>
      <td className="px-5 py-4 max-w-xs">
        <p className="text-xs text-surface-400 truncate">{response.body}</p>
      </td>
      <td className="px-5 py-4">
        <div>
          <p className="text-xs text-surface-300">{response.createdByName}</p>
          <p className="text-xs text-surface-500">{formatRelativeTime(response.createdAt)}</p>
        </div>
      </td>
      <td className="px-5 py-4">
        <div className="flex items-center gap-1 justify-end">
          <button
            onClick={() => onEdit(response)}
            className="p-1.5 rounded-lg text-surface-400 hover:text-surface-100 hover:bg-surface-700 transition-colors"
            aria-label="Editar"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onDelete(response)}
            className="p-1.5 rounded-lg text-surface-400 hover:text-danger hover:bg-danger/10 transition-colors"
            aria-label="Excluir"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </td>
    </tr>
  )
}

// ── Mobile card ─────────────────────────────────────────────────────────────

function QuickReplyCard({
  response,
  onEdit,
  onDelete,
}: {
  response: CannedResponse
  onEdit: (r: CannedResponse) => void
  onDelete: (r: CannedResponse) => void
}) {
  const { open: openContextMenu } = useContextMenuCtx()

  const buildItems = useCallback((): ContextMenuEntry[] => [
    { label: 'Editar', icon: Pencil, onClick: () => onEdit(response) },
    {
      label: 'Copiar atalho',
      icon: Copy,
      onClick: () => navigator.clipboard.writeText(`/${response.shortcut}`).catch(() => {}),
    },
    {
      label: 'Copiar conteúdo',
      icon: Copy,
      onClick: () => navigator.clipboard.writeText(response.body).catch(() => {}),
    },
    { separator: true },
    { label: 'Excluir', icon: Trash2, danger: true, onClick: () => onDelete(response) },
  ], [response, onEdit, onDelete])

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    openContextMenu(e.clientX, e.clientY, buildItems())
  }, [openContextMenu, buildItems])

  const handleMoreClick = useCallback((e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    e.preventDefault()
    // Ancora o menu logo abaixo+esquerda do botao "...".
    const rect = e.currentTarget.getBoundingClientRect()
    openContextMenu(rect.right - 4, rect.bottom + 4, buildItems())
  }, [openContextMenu, buildItems])

  return (
    <button
      type="button"
      onClick={() => onEdit(response)}
      onContextMenu={handleContextMenu}
      className="w-full text-left bg-surface-900 border border-surface-800 rounded-2xl p-4 flex flex-col gap-2 active:bg-surface-800/60 transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <code className="text-xs font-mono text-brand-300 bg-brand-900/20 px-2 py-1 rounded-lg flex-shrink-0">
          {response.shortcut}
        </code>
        <span
          role="button"
          tabIndex={0}
          onClick={handleMoreClick}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleMoreClick(e as unknown as React.MouseEvent<HTMLButtonElement>) }}
          aria-label="Mais opções"
          className="-m-1.5 p-1.5 rounded-lg text-surface-400 hover:text-surface-100 hover:bg-surface-800 transition-colors flex-shrink-0 cursor-pointer"
        >
          <MoreVertical className="w-4 h-4" />
        </span>
      </div>

      <p className="text-sm font-semibold text-surface-100 leading-snug">{response.title}</p>

      <p className="text-xs text-surface-400 leading-relaxed line-clamp-2">{response.body}</p>

      <div className="flex items-center gap-1.5 text-[11px] text-surface-500 pt-1">
        <span>Por {response.createdByName}</span>
        <span aria-hidden>·</span>
        <span>{formatRelativeTime(response.createdAt)}</span>
      </div>
    </button>
  )
}

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api'

export function QuickReplies() {
  const { toast, toasts, dismiss } = useToast()
  const [responses, setResponses] = useState<CannedResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<CannedResponse | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<CannedResponse | null>(null)

  useEffect(() => {
    axios.get<{ data: CannedResponse[] } | CannedResponse[]>(`${API}/canned-responses`).then((r) => {
      const list = Array.isArray(r.data) ? r.data : r.data.data
      setResponses(list)
      setLoading(false)
    })
  }, [])

  const filtered = responses.filter(
    (r) =>
      r.shortcut.toLowerCase().includes(search.toLowerCase()) ||
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.body.toLowerCase().includes(search.toLowerCase())
  )

  const handleSave = async (data: { shortcut: string; title: string; body: string }) => {
    if (editTarget) {
      const r = await axios.patch<CannedResponse>(`${API}/canned-responses/${editTarget.id}`, data)
      setResponses((prev) => prev.map((x) => x.id === editTarget.id ? r.data : x))
      toast('Resposta atualizada.', 'success')
    } else {
      const r = await axios.post<CannedResponse>(`${API}/canned-responses`, data)
      setResponses((prev) => [...prev, r.data])
      toast('Resposta criada!', 'success')
    }
    setEditTarget(null)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    await axios.delete(`${API}/canned-responses/${deleteTarget.id}`)
    setResponses((prev) => prev.filter((x) => x.id !== deleteTarget.id))
    toast('Resposta excluída.', 'success')
    setDeleteTarget(null)
  }

  const openCreate = () => { setEditTarget(null); setModalOpen(true) }
  const openEdit = (r: CannedResponse) => { setEditTarget(r); setModalOpen(true) }

  return (
    <div className="max-w-3xl">
      <SectionHeader
        title="Respostas Rápidas"
        description="Crie atalhos de texto para agilizar o atendimento."
        action={
          <>
            {/* Mobile: icon-only FAB-style */}
            <button
              onClick={openCreate}
              aria-label="Nova resposta"
              className="md:hidden w-10 h-10 flex items-center justify-center bg-brand-600 hover:bg-brand-500 text-surface-950 rounded-xl transition-colors"
            >
              <Plus className="w-5 h-5" />
            </button>
            {/* Desktop: full label */}
            <button
              onClick={openCreate}
              className="hidden md:flex items-center gap-2 px-4 py-2.5 bg-brand-600 hover:bg-brand-500 text-surface-950 text-sm font-semibold rounded-xl transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nova resposta
            </button>
          </>
        }
      />

      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400 pointer-events-none" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar atalho, título ou texto..."
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="bg-surface-900 border border-surface-800 rounded-2xl flex items-center justify-center h-32">
          <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-surface-900 border border-surface-800 rounded-2xl p-10 text-center text-sm text-surface-400">
          {search ? 'Nenhuma resposta encontrada.' : 'Nenhuma resposta rápida criada ainda.'}
        </div>
      ) : (
        <>
          {/* Mobile: card list */}
          <div className="md:hidden flex flex-col gap-2.5">
            {filtered.map((cr) => (
              <QuickReplyCard
                key={cr.id}
                response={cr}
                onEdit={openEdit}
                onDelete={(r) => setDeleteTarget(r)}
              />
            ))}
          </div>

          {/* Desktop: table */}
          <div className="hidden md:block bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-surface-800">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-surface-500 uppercase tracking-wider">Atalho</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-surface-500 uppercase tracking-wider">Título</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-surface-500 uppercase tracking-wider">Preview</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-surface-500 uppercase tracking-wider">Criado por</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-800">
                {filtered.map((cr) => (
                  <QuickReplyRow
                    key={cr.id}
                    response={cr}
                    onEdit={openEdit}
                    onDelete={(r) => setDeleteTarget(r)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <QuickReplyModal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditTarget(null) }}
        editing={editTarget}
        onSave={handleSave}
      />

      <ConfirmModal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Excluir resposta rápida"
        description={`Tem certeza que deseja excluir o atalho "${deleteTarget?.shortcut}"? Esta ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        danger
      />
      <ToastContainer toasts={toasts} onDismiss={dismiss} />
    </div>
  )
}
