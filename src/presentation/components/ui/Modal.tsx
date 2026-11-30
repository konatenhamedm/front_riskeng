import type { ReactNode } from 'react'
import { Modal as FrontWebModal } from '@/components/ui/Modal'
import { Button } from './Button'

/** Adaptateur : réutilise la modale du front-web (en-tête #0b5f83, corps animé) avec l'API `open`. */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }: {
  open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl'
}) {
  return <FrontWebModal isOpen={open} onClose={onClose} title={title} description={description} size={size} footer={footer}>{children}</FrontWebModal>
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirmer', danger, loading }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: ReactNode; confirmLabel?: string; danger?: boolean; loading?: boolean
}) {
  return (
    <FrontWebModal isOpen={open} onClose={onClose} title={title} size="sm" variant={danger ? 'danger' : 'default'}
      footer={<><Button variant="secondary" onClick={onClose}>Annuler</Button><Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button></>}>
      <p className="text-sm text-gray-600">{message}</p>
    </FrontWebModal>
  )
}
