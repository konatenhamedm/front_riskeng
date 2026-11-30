import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, History, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api, ApiError } from '@/lib/api'
import { fmtDateTime } from '@/lib/format'
import type { EvalResult, Formula, FormulaVariable, FormulaVersion, Parameter, TestCase } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input, Textarea } from '../../components/ui/Field'
import { ConfirmDialog, Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/Toast'

const FUNCS = ['SI(condition; alors; sinon)', 'MIN(a; b)', 'MAX(a; b)', 'ABS(x)', 'ARRONDI(x; 2)', 'SOMME(a; b)', 'ET(a; b)', 'OU(a; b)', 'NON(a)']
const cell = 'w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-sm focus:border-brand focus:outline-none disabled:opacity-60'
interface TestResult { name: string; ok: boolean; status: string; value: string | null; detail: string }

export function FormulaEditorModal({ formula, canEdit, onClose }: { formula: Formula | null; canEdit: boolean; onClose: () => void }) {
  const toast = useToast()
  const qc = useQueryClient()
  const isNew = !formula
  const cur = formula?.current
  const params = useQuery({ queryKey: ['parameters'], queryFn: () => api.get<Parameter[]>('/formulas/parameters/') })
  const history = useQuery({ queryKey: ['formula-history', formula?.code], enabled: !!formula, queryFn: () => api.get<FormulaVersion[]>(`/formulas/formulas/${formula!.code}/history/`) })

  const [code, setCode] = useState('')
  const [label, setLabel] = useState(formula?.label ?? '')
  const [description, setDescription] = useState(formula?.description ?? '')
  const [unit, setUnit] = useState(formula?.unit ?? '')
  const [decimals, setDecimals] = useState(formula?.decimals ?? 2)
  const [expression, setExpression] = useState(cur?.expression ?? '')
  const [variables, setVariables] = useState<FormulaVariable[]>(cur?.variables ?? [])
  const [validations, setValidations] = useState(cur?.validations ?? [])
  const [cases, setCases] = useState<TestCase[]>(cur?.test_cases ?? [])
  const [comment, setComment] = useState('')
  const [tab, setTab] = useState<'edit' | 'history'>('edit')
  const [live, setLive] = useState<Record<string, string>>({})
  const [result, setResult] = useState<EvalResult | null>(null)
  const [failed, setFailed] = useState<TestResult[] | null>(null)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState<'reset' | 'delete' | null>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const dirty = isNew || expression !== cur?.expression || JSON.stringify(variables) !== JSON.stringify(cur?.variables) || JSON.stringify(validations) !== JSON.stringify(cur?.validations)
    || JSON.stringify(cases) !== JSON.stringify(cur?.test_cases) || label !== formula?.label || description !== formula?.description

  // Essai en direct : évaluation différée à chaque frappe
  useEffect(() => {
    const t = window.setTimeout(async () => {
      if (!expression.trim()) { setResult(null); return }
      const values: Record<string, string | null> = {}
      for (const [k, v] of Object.entries(live)) values[k] = v === '' ? null : v
      try {
        const r = await api.post<EvalResult>('/formulas/evaluate/', { expression, values, validations: validations.filter(v => v.expr.trim()), required: variables.filter(v => v.required).map(v => v.name) })
        setResult(r)
        if (isNew) setVariables(vs => { const known = new Set(vs.map(v => v.name)); const add = r.variables.filter(n => !known.has(n)).map(n => ({ name: n, label: n, unit: '', kind: 'number' as const, required: true })); return add.length ? [...vs, ...add] : vs })
      } catch { setResult(null) }
    }, 350)
    return () => window.clearTimeout(t)
  }, [expression, live, validations, variables, isNew])

  const insert = (text: string) => {
    const el = area.current
    if (!el || !canEdit) return
    const [a, b] = [el.selectionStart, el.selectionEnd]
    const next = expression.slice(0, a) + text + expression.slice(b)
    setExpression(next)
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + text.length, a + text.length) })
  }
  const done = () => { ['formulas', 'formula-history'].forEach(k => qc.invalidateQueries({ queryKey: [k] })) }

  const save = useMutation({
    mutationFn: () => {
      const body = { expression, variables, validations: validations.filter(v => v.expr.trim()), test_cases: cases, comment, label, description }
      return isNew ? api.post<Formula>('/formulas/formulas/', { ...body, code, unit, decimals }) : api.post<Formula>(`/formulas/formulas/${formula!.code}/versions/`, body)
    },
    onSuccess: () => { toast.success(isNew ? 'Formule créée.' : 'Nouvelle version enregistrée : elle s’applique aux prochains calculs.'); done(); onClose() },
    onError: e => {
      setFailed(null); setError('')
      if (e instanceof ApiError && e.code === 'formula_tests_failed') { setFailed(e.data.results.filter((r: TestResult) => !r.ok)); setError(e.message) }
      else setError(e instanceof Error ? e.message : 'Enregistrement impossible.')
    },
  })
  const reset = useMutation({ mutationFn: () => api.post(`/formulas/formulas/${formula!.code}/reset/`), onSuccess: () => { toast.success('Formule d’origine restaurée (nouvelle version).'); done(); onClose() }, onError: e => toast.error(e) })
  const del = useMutation({ mutationFn: () => api.del(`/formulas/formulas/${formula!.code}/`), onSuccess: () => { toast.success('Formule supprimée.'); done(); onClose() }, onError: e => toast.error(e) })

  const loadVersion = (v: FormulaVersion) => { setExpression(v.expression); setVariables(v.variables); setValidations(v.validations); setCases(v.test_cases); setTab('edit'); toast.info(`Version ${v.version_no} chargée dans l’éditeur : enregistrez pour la republier.`) }
  const setVar = (i: number, f: Partial<FormulaVariable>) => setVariables(vs => vs.map((v, j) => j === i ? { ...v, ...f } : v))
  const setCase = (i: number, f: Partial<TestCase>) => setCases(cs => cs.map((c, j) => j === i ? { ...c, ...f } : c))
  const shown = result && (result.status === 'OK' ? `${result.value}` : '')

  return (
    <Modal open onClose={onClose} size="3xl" title={isNew ? 'Nouvelle formule libre' : `${formula!.label}`} description={isNew ? 'Une formule libre sert de calculateur : définissez ses variables et testez-la.' : `${formula!.code} · version ${cur!.version_no}${formula!.is_builtin ? ' · formule d’origine (cahier des charges)' : ' · formule libre'}`}
      footer={<div className="flex w-full flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          {canEdit && formula?.is_builtin && <Button size="sm" variant="ghost" icon={<RotateCcw className="size-4" />} onClick={() => setConfirm('reset')}>Restaurer l’origine</Button>}
          {canEdit && formula && !formula.is_builtin && <Button size="sm" variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => setConfirm('delete')}>Supprimer</Button>}
        </div>
        <div className="flex gap-2"><Button variant="secondary" onClick={onClose}>{canEdit ? 'Annuler' : 'Fermer'}</Button>
          {canEdit && <Button loading={save.isPending} disabled={!dirty || !expression.trim() || (isNew && (!code || !label))} onClick={() => save.mutate()}>{isNew ? 'Créer la formule' : 'Enregistrer une nouvelle version'}</Button>}</div></div>}>
      <div className="space-y-5">
        {!isNew && <div className="flex gap-2">{(['edit', 'history'] as const).map(t => <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`rounded-full border px-3.5 py-1.5 text-xs font-bold ${tab === t ? 'border-brand bg-brand text-brand-fg' : 'border-line text-muted'}`}>{t === 'edit' ? 'Formule' : `Historique (${formula!.version_count})`}</button>)}</div>}

        {tab === 'history' && (
          <ul className="space-y-2">{history.data?.map(v => (
            <li key={v.id} className="rounded-xl border border-line p-3 text-sm">
              <div className="flex flex-wrap items-center gap-2"><Badge tone="brand">v{v.version_no}</Badge><span className="text-xs text-muted">{fmtDateTime(v.created_at)} · {v.author_name ?? 'système'}</span>
                {canEdit && v.version_no !== cur?.version_no && <Button size="sm" variant="secondary" icon={<History className="size-3.5" />} onClick={() => loadVersion(v)}>Charger</Button>}</div>
              <code className="mt-1.5 block break-words rounded-lg bg-surface-2 p-2 text-xs">{v.expression}</code>
              {v.comment && <p className="mt-1 text-xs text-muted">{v.comment}</p>}
            </li>))}</ul>
        )}

        {tab === 'edit' && <>
          {isNew && <div className="grid gap-3 sm:grid-cols-4"><Input label="Code" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="RATIO_SINISTRALITE" hint="Majuscules, chiffres et _" />
            <div className="sm:col-span-2"><Input label="Libellé" value={label} onChange={e => setLabel(e.target.value)} /></div>
            <div className="grid grid-cols-2 gap-2"><Input label="Unité" value={unit} onChange={e => setUnit(e.target.value)} /><Input label="Décimales" type="number" min={0} max={8} value={decimals} onChange={e => setDecimals(Number(e.target.value))} /></div></div>}
          {!isNew && canEdit && <div className="grid gap-3 sm:grid-cols-2"><Input label="Libellé" value={label} onChange={e => setLabel(e.target.value)} /><Textarea label="Description" value={description} onChange={e => setDescription(e.target.value)} /></div>}
          {!isNew && !canEdit && formula!.description && <p className="text-sm text-muted">{formula!.description}</p>}

          <div className="space-y-2">
            <label htmlFor="expr" className="block text-[13px] font-medium">Formule</label>
            <textarea id="expr" ref={area} value={expression} onChange={e => setExpression(e.target.value)} readOnly={!canEdit} rows={3} spellCheck={false} aria-describedby="expr-help"
              className="w-full rounded-xl border border-line bg-surface-2 p-3 font-mono text-sm focus:border-brand focus:outline-none" placeholder="surface_retenue * cout_unitaire + couts_annexes" />
            {canEdit && <div className="space-y-1.5"><div className="flex flex-wrap gap-1.5"><span className="text-[11px] font-bold uppercase text-muted">Variables</span>{variables.map(v => <button key={v.name} type="button" onClick={() => insert(v.name)} title={`${v.label}${v.unit ? ` (${v.unit})` : ''}`} className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-xs hover:bg-brand-soft">{v.name}</button>)}</div>
              {(params.data?.length ?? 0) > 0 && <div className="flex flex-wrap gap-1.5"><span className="text-[11px] font-bold uppercase text-muted">Paramètres</span>{params.data!.map(p => <button key={p.code} type="button" onClick={() => insert(p.code)} title={`${p.label} = ${p.value}`} className="rounded-md border border-line bg-info-soft px-2 py-0.5 font-mono text-xs hover:bg-brand-soft">{p.code}</button>)}</div>}
              <div className="flex flex-wrap gap-1.5"><span className="text-[11px] font-bold uppercase text-muted">Fonctions</span>{FUNCS.map(f => <button key={f} type="button" onClick={() => insert(f)} className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-xs hover:bg-brand-soft">{f}</button>)}</div></div>}
            <p id="expr-help" className="text-xs text-muted">Opérateurs + − × ÷ · comparaisons &lt; ≤ &gt; ≥ = ≠ · décimales avec « , » si vous séparez les arguments par « ; ». Une entrée absente donne « À compléter » ; zéro est une valeur.</p>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-line p-3.5">
              <div className="text-[13px] font-semibold">Essai en direct</div>
              <div className="grid gap-2 sm:grid-cols-2">{variables.map(v => <div key={v.name}><label className="text-[11px] font-bold uppercase text-muted">{v.label}{v.unit ? ` (${v.unit})` : ''}</label>
                <input inputMode="decimal" className={cell} value={live[v.name] ?? ''} placeholder="absent" aria-label={v.label} onChange={e => setLive(l => ({ ...l, [v.name]: e.target.value }))} /></div>)}</div>
              <div role="status" aria-live="polite" className="rounded-xl bg-surface-2 p-3 text-sm">
                {!result && <span className="text-muted">Saisissez une formule…</span>}
                {result?.status === 'OK' && <div><div className="text-xs text-muted">Résultat</div><div className="text-xl font-bold tabular-nums">{shown} <span className="text-sm font-semibold text-muted">{formula?.unit ?? unit}</span></div></div>}
                {result?.status === 'INCOMPLETE' && <span className="font-semibold text-warn">À compléter : {result.missing.join(', ')}</span>}
                {result?.status === 'BLOCKED' && <span className="font-semibold text-bad">Bloqué : {result.message}</span>}
                {(result?.status === 'ERROR' || result?.status === 'SYNTAX') && <span className="font-semibold text-bad">{result.message}</span>}
              </div>
            </div>
            <div className="space-y-2 rounded-xl border border-line p-3.5">
              <div className="flex items-center justify-between"><div className="text-[13px] font-semibold">Conditions bloquantes</div>{canEdit && <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => setValidations(v => [...v, { expr: '', message: '' }])}>Ajouter</Button>}</div>
              <p className="text-xs text-muted">Si une condition est fausse, le calcul est bloqué et le message s’affiche (ex. « débit &gt; 0 »).</p>
              {validations.map((v, i) => <div key={i} className="grid grid-cols-[1fr_1.3fr_auto] gap-2"><input className={`${cell} font-mono`} disabled={!canEdit} value={v.expr} placeholder="debit > 0" aria-label="Condition" onChange={e => setValidations(vs => vs.map((x, j) => j === i ? { ...x, expr: e.target.value } : x))} />
                <input className={cell} disabled={!canEdit} value={v.message} placeholder="Message affiché" aria-label="Message" onChange={e => setValidations(vs => vs.map((x, j) => j === i ? { ...x, message: e.target.value } : x))} />
                {canEdit && <button aria-label="Retirer la condition" onClick={() => setValidations(vs => vs.filter((_, j) => j !== i))} className="rounded-lg p-2 text-muted hover:bg-bad-soft hover:text-bad"><Trash2 className="size-4" /></button>}</div>)}
              {validations.length === 0 && <p className="text-xs text-subtle">Aucune.</p>}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[13px] font-semibold">Variables</div>
            <div className="overflow-x-auto rounded-xl border border-line"><table className="w-full text-sm"><thead className="bg-surface-2 text-[11px] uppercase text-muted"><tr><th className="px-3 py-2 text-left">Nom</th><th className="px-3 py-2 text-left">Libellé</th><th className="px-3 py-2 text-left">Unité</th><th className="px-3 py-2 text-left">Obligatoire</th>{isNew && <th />}</tr></thead>
              <tbody>{variables.map((v, i) => <tr key={v.name} className="border-t border-line"><td className="px-3 py-1.5 font-mono text-xs">{v.name}</td>
                <td className="px-3 py-1.5"><input className={cell} disabled={!canEdit} value={v.label} aria-label="Libellé" onChange={e => setVar(i, { label: e.target.value })} /></td>
                <td className="px-3 py-1.5"><input className={`${cell} w-24`} disabled={!canEdit} value={v.unit} aria-label="Unité" onChange={e => setVar(i, { unit: e.target.value })} /></td>
                <td className="px-3 py-1.5"><input type="checkbox" className="size-4 accent-[var(--brand)]" disabled={!canEdit} checked={v.required} aria-label="Obligatoire" onChange={e => setVar(i, { required: e.target.checked })} title="Décoché : une valeur absente compte pour 0" /></td>
                {isNew && <td className="px-2"><button aria-label="Retirer" onClick={() => setVariables(vs => vs.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-muted hover:text-bad"><Trash2 className="size-4" /></button></td>}</tr>)}</tbody></table></div>
            {!isNew && <p className="text-xs text-muted">Les variables sont fournies par l’application : leurs noms sont figés ; leur libellé et leur caractère obligatoire sont modifiables.</p>}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between"><div><div className="text-[13px] font-semibold">Cas d’essai <span className="font-normal text-muted">— toute modification doit les satisfaire</span></div></div>
              {canEdit && <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => setCases(c => [...c, { name: `Cas ${c.length + 1}`, inputs: {}, expected: '' }])}>Ajouter un cas</Button>}</div>
            {cases.length > 0 && <div className="overflow-x-auto rounded-xl border border-line"><table className="w-full text-sm"><thead className="bg-surface-2 text-[11px] uppercase text-muted"><tr><th className="px-2 py-2 text-left">Nom</th>{variables.map(v => <th key={v.name} className="px-2 py-2 text-left">{v.name}</th>)}<th className="px-2 py-2 text-left">Attendu</th><th className="px-2 py-2 text-left">Ou statut</th>{canEdit && <th />}</tr></thead>
              <tbody>{cases.map((c, i) => <tr key={i} className="border-t border-line">
                <td className="px-2 py-1.5"><input className={`${cell} min-w-[140px]`} disabled={!canEdit} value={c.name ?? ''} aria-label="Nom du cas" onChange={e => setCase(i, { name: e.target.value })} /></td>
                {variables.map(v => <td key={v.name} className="px-2 py-1.5"><input className={`${cell} min-w-[90px]`} disabled={!canEdit} inputMode="decimal" placeholder="absent" aria-label={`${c.name} ${v.name}`} value={c.inputs[v.name] == null ? '' : String(c.inputs[v.name])}
                  onChange={e => setCase(i, { inputs: { ...c.inputs, [v.name]: e.target.value === '' ? null : e.target.value } })} /></td>)}
                <td className="px-2 py-1.5"><input className={`${cell} min-w-[100px]`} disabled={!canEdit} inputMode="decimal" aria-label="Résultat attendu" value={c.expected ?? ''} onChange={e => setCase(i, { expected: e.target.value, expected_status: e.target.value ? null : c.expected_status })} /></td>
                <td className="px-2 py-1.5"><select className={cell} disabled={!canEdit} aria-label="Statut attendu" value={c.expected_status ?? ''} onChange={e => setCase(i, { expected_status: e.target.value || null })}><option value="">—</option><option value="INCOMPLETE">À compléter</option><option value="BLOCKED">Bloqué</option><option value="ERROR">Erreur</option></select></td>
                {canEdit && <td className="px-2"><button aria-label="Retirer le cas" onClick={() => setCases(cs => cs.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-muted hover:text-bad"><Trash2 className="size-4" /></button></td>}</tr>)}</tbody></table></div>}
          </div>

          {canEdit && !isNew && <Input label="Motif de la modification (journalisé)" value={comment} onChange={e => setComment(e.target.value)} placeholder="Ex. Majoration de 10 % demandée par le cabinet" />}
          {error && <div role="alert" className="space-y-2 rounded-xl border border-bad/30 bg-bad-soft p-3.5 text-sm text-bad"><div className="flex items-start gap-2 font-semibold"><AlertTriangle className="mt-0.5 size-4 shrink-0" />{error}</div>
            {failed?.map((f, i) => <div key={i} className="rounded-lg bg-surface p-2 text-xs text-fg"><b>{f.name || `Cas ${i + 1}`}</b> — {f.detail}</div>)}
            {failed && <p className="text-xs">Corrigez la formule, ou mettez à jour le résultat attendu si le changement est voulu.</p>}</div>}
          {!error && dirty && canEdit && <p className="flex items-center gap-1.5 text-xs text-muted"><CheckCircle2 className="size-3.5" />La version précédente est conservée ; les valeurs déjà validées gardent la version utilisée.</p>}
        </>}
      </div>
      <ConfirmDialog open={confirm === 'reset'} onClose={() => setConfirm(null)} title="Restaurer la formule d’origine ?" confirmLabel="Restaurer" loading={reset.isPending} message="La formule du cahier des charges redevient la version courante (nouvelle version ; l’historique est conservé)." onConfirm={() => reset.mutate()} />
      <ConfirmDialog open={confirm === 'delete'} onClose={() => setConfirm(null)} danger title="Supprimer cette formule ?" confirmLabel="Supprimer" loading={del.isPending} message="La formule libre et son historique seront supprimés." onConfirm={() => del.mutate()} />
    </Modal>
  )
}
