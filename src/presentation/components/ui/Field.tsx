import { Eye, EyeOff } from 'lucide-react'
import { Children, Fragment, isValidElement, useId, useState, type InputHTMLAttributes, type ReactElement, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { CustomSelect } from '@/components/ui/CustomSelect'
import { cn } from '@/lib/utils'

const control =
  'w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-fg placeholder:text-subtle transition-[border-color,box-shadow] hover:border-subtle focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand/15 disabled:opacity-60 aria-[invalid=true]:border-bad'

export function Field({ label, error, hint, children, className, htmlFor }: {
  label?: string; error?: string; hint?: ReactNode; children: ReactNode; className?: string; htmlFor?: string
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <label htmlFor={htmlFor} className="block text-[13px] font-medium text-fg">{label}</label>}
      {children}
      {error ? <p role="alert" className="text-xs font-medium text-bad">{error}</p> : hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  )
}

type InputProps = InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string; hint?: ReactNode; wrapperClassName?: string }
export function Input({ label, error, hint, className, wrapperClassName, id, ...rest }: InputProps) {
  const uid = useId()
  const [shown, setShown] = useState(false)
  const isPassword = rest.type === 'password'
  return (
    <Field label={label} error={error} hint={hint} htmlFor={id ?? uid} className={wrapperClassName}>
      {isPassword ? (
        <div className="relative">
          <input id={id ?? uid} aria-invalid={!!error} className={cn(control, 'pr-11', className)} {...rest} type={shown ? 'text' : 'password'} />
          <button type="button" onClick={() => setShown(v => !v)} tabIndex={-1}
            aria-label={shown ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={shown}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-muted hover:text-fg">
            {shown ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
      ) : (
        <input id={id ?? uid} aria-invalid={!!error} className={cn(control, className)} {...rest} />
      )}
    </Field>
  )
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> & {
  label?: string; error?: string; hint?: ReactNode; wrapperClassName?: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange?: (e: any) => void
}

/** Aplatit les fragments : `<>{options}</>` doit fournir ses <option> comme s'ils étaient directs (sinon la liste s'affiche vide). */
const flattenChildren = (children: ReactNode): ReactNode[] =>
  Children.toArray(children).flatMap(c => (isValidElement(c) && c.type === Fragment ? flattenChildren((c.props as { children?: ReactNode }).children) : [c]))

/** Même API qu'un <select> natif (enfants <option>) mais rendu par le CustomSelect du front-web. */
export function Select({ label, error, hint, wrapperClassName, children, value, onChange, disabled, id }: SelectProps) {
  const uid = useId()
  const options = flattenChildren(children)
    .filter((c): c is ReactElement<{ value?: string | number; children?: ReactNode }> => isValidElement(c) && c.type === 'option')
    .map(c => ({ value: String(c.props.value ?? Children.toArray(c.props.children).join('')), label: Children.toArray(c.props.children).join('') }))
  const current = options.find(o => o.value === String(value ?? '')) ?? null
  return (
    <Field label={label} error={error} hint={hint} htmlFor={id ?? uid} className={wrapperClassName}>
      <CustomSelect options={options} value={current} isClearable={false} isSearchable={options.length > 8} isDisabled={disabled} error={error}
        containerClassName="mb-0" instanceId={id ?? uid} onChange={(o: { value: string } | null) => onChange?.({ target: { value: o?.value ?? '' } })} />
    </Field>
  )
}

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string; hint?: ReactNode }
export function Textarea({ label, error, hint, className, id, ...rest }: TextareaProps) {
  const uid = useId()
  return (
    <Field label={label} error={error} hint={hint} htmlFor={id ?? uid}>
      <textarea id={id ?? uid} rows={3} aria-invalid={!!error} className={cn(control, 'resize-y', className)} {...rest} />
    </Field>
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-brand' : 'bg-line')}>
        <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
      <span><span className="block text-sm font-semibold">{label}</span>{hint && <span className="block text-xs text-muted">{hint}</span>}</span>
    </label>
  )
}
