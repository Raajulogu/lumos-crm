'use client'

// components/common/PasswordDeleteModal.tsx
// Global security confirmation modal requiring logged-in user's password before deleting entities.

import { useState } from 'react'
import { Modal, Button } from '@/components/ui'
import { AlertTriangle, Lock, Eye, EyeOff } from 'lucide-react'

interface PasswordDeleteModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (password: string) => Promise<void>
  entityLabel: string // e.g., "Project" or "Client"
  entityName: string
  warningText?: string
}

export function PasswordDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  entityLabel,
  entityName,
  warningText,
}: PasswordDeleteModalProps) {
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  function handleClose() {
    if (isDeleting) return
    setPassword('')
    setError('')
    setShowPassword(false)
    onClose()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!password) {
      setError('Please enter your login password to confirm deletion.')
      return
    }
    setError('')
    setIsDeleting(true)
    try {
      await onConfirm(password)
      setPassword('')
      setShowPassword(false)
      onClose()
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Password verification failed. Deletion cancelled.',
      )
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Delete ${entityLabel}`}
      description={`Confirm permanent removal of ${entityName}`}
      size="sm"
      footer={
        <>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleClose}
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="password-delete-form"
            variant="danger"
            size="sm"
            isLoading={isDeleting}
            disabled={!password}
          >
            Verify & Delete {entityLabel}
          </Button>
        </>
      }
    >
      <form id="password-delete-form" onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="p-3 rounded-xl bg-danger-light border border-danger/30 text-danger-dark flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">This action cannot be undone.</p>
            <p className="mt-0.5 opacity-90 leading-relaxed">
              {warningText ||
                `You are about to permanently delete "${entityName}". If you only want to pause access or hide it temporarily, use Deactivate instead.`}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-2.5 rounded-lg bg-danger-light border border-danger/40 text-danger-dark font-medium">
            {error}
          </div>
        )}

        <div>
          <label className="text-xs font-semibold text-text-primary block mb-1.5">
            Enter Your Login Password <span className="text-danger">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-muted">
              <Lock className="h-3.5 w-3.5" />
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Your CRM login password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value)
                setError('')
              }}
              autoComplete="current-password"
              required
              className="w-full h-10 rounded-lg border border-border bg-white pl-9 pr-10 text-xs text-text-primary focus:border-danger focus:outline-none focus:ring-1 focus:ring-danger"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-text-muted hover:text-text-secondary cursor-pointer"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

