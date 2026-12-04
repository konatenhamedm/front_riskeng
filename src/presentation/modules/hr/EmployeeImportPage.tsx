import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { api } from '@/lib/api'
import type { EmployeeImportPreview, EmployeeImportResult } from '@/lib/types'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader, KpiCard } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Toggle } from '../../components/ui/Field'
import { ErrorState, PageHeader } from '../../components/ui/misc'
import { useToast } from '../../components/ui/Toast'
import { InviteSummary } from './EmployeesPage'
import { OrgPicker, useHrOrg } from './useHrOrg'

type Row = EmployeeImportPreview['rows'][number]
const ACTION: Record<Row['action'], { label: string; tone: 'ok' | 'info' | 'neutral' | 'bad' }> = {
  create: { label: 'À créer', tone: 'ok' }, update: { label: 'À mettre à jour', tone: 'info' }, unchanged: { label: 'Inchangé', tone: 'neutral' }, error: { label: 'Erreur', tone: 'bad' },
}

export function EmployeeImportPage() {
  const toast = useToast()
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const { orgs, org, setOrg, error: orgError, refetch } = useHrOrg()
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<EmployeeImportPreview | null>(null)
  const [accounts, setAccounts] = useState(false)
  const [done, setDone] = useState<EmployeeImportResult | null>(null)

  const form = (f: File, extra: Record<string, string>) => { const fd = new FormData(); fd.append('file', f); fd.append('organization', org!.id); Object.entries(extra).forEach(([k, v]) => fd.append(k, v)); return fd }
  const check = useMutation({
    mutationFn: (f: File) => api.post<EmployeeImportPreview>('/hr/employees/import/preview/', form(f, {})),
    onSuccess: p => { setPreview(p); setDone(null) }, onError: e => { setPreview(null); toast.error(e) },
  })
  const apply = useMutation({
    mutationFn: (skip: boolean) => api.post<EmployeeImportResult>('/hr/employees/import/', form(file!, { create_accounts: String(accounts), skip_errors: String(skip) })),
    onSuccess: r => { setDone(r); setPreview(null); setFile(null); qc.invalidateQueries({ queryKey: ['hr-employees'] }); qc.invalidateQueries({ queryKey: ['hr-organizations'] }) },
    onError: e => toast.error(e),
  })
  const reset = () => { setFile(null); setPreview(null); setDone(null) }

  const st = preview?.stats
  const cols: Column<Row>[] = [
    { key: 'r', header: 'Ligne', cell: r => r.row },
    { key: 'a', header: 'Résultat', cell: r => <Badge tone={ACTION[r.action].tone} dot>{ACTION[r.action].label}</Badge> },
    { key: 'm', header: 'Matricule', cell: r => <code className="text-xs">{r.matricule}</code> },
    { key: 'n', header: 'Employé', cell: r => <div><div className="font-medium">{r.name}</div><div className="text-xs text-muted">{r.email}</div>{r.warning && <div className="text-xs text-amber-600">{r.warning}</div>}</div> },
  ]

  return (
    <div className="space-y-4">
      <PageHeader icon={<FileSpreadsheet className="size-5" />} title="Importer des employés" subtitle="Téléchargez le modèle, renseignez vos employés, puis envoyez le fichier : un aperçu s’affiche avant toute modification." />
      {orgError && <ErrorState error={orgError} onRetry={() => refetch()} />}
      {org && (
        <Card>
          <CardHeader title="1. Télécharger le modèle et envoyer le fichier" subtitle="Une ligne par employé. Matricule, nom et prénoms sont obligatoires ; l’e-mail est nécessaire pour créer un compte. Réimporter un fichier met à jour les fiches existantes (clé : matricule), sans doublon." />
          <div className="flex flex-wrap items-end gap-3 p-5">
            <OrgPicker orgs={orgs} value={org.id} onChange={id => { setOrg(id); reset() }} />
            <input ref={fileRef} type="file" accept=".xlsx" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) { setFile(f); check.mutate(f) } e.target.value = '' }} />
            <Button variant="secondary" icon={<Download className="size-4" />} onClick={() => api.download('/hr/employees/template/', { organization: org.id }, 'RISKENG_Modele_Employes.xlsx').catch(e => toast.error(e))}>Télécharger le modèle Excel</Button>
            <Button icon={<Upload className="size-4" />} loading={check.isPending} onClick={() => fileRef.current?.click()}>Choisir mon fichier…</Button>
          </div>
        </Card>
      )}

      {preview && st && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="À créer" value={st.to_create} icon={<CheckCircle2 className="size-5" />} tone="ok" />
            <KpiCard label="À mettre à jour" value={st.to_update} icon={<CheckCircle2 className="size-5" />} tone="info" />
            <KpiCard label="Inchangés" value={st.unchanged} icon={<CheckCircle2 className="size-5" />} tone="brand" />
            <KpiCard label="Lignes en erreur" value={st.errors} icon={<CheckCircle2 className="size-5" />} tone={st.errors ? 'bad' : 'ok'} />
          </div>
          {preview.errors.length > 0 && (
            <Card><CardHeader title="Erreurs à corriger" subtitle={`${preview.error_total} problème(s) dans « ${file?.name} ». Corrigez le fichier et renvoyez-le, ou importez uniquement les lignes valides.`} />
              <DataTable columns={[{ key: 'r', header: 'Ligne', cell: e => e.row }, { key: 'f', header: 'Colonne', cell: e => <code className="text-xs">{e.field}</code> }, { key: 'm', header: 'Problème', cell: e => e.message }] as Column<EmployeeImportPreview['errors'][number]>[]}
                rows={preview.errors} rowKey={e => `${e.row}-${e.field}-${e.message}`} /></Card>
          )}
          <Card>
            <CardHeader title="2. Aperçu" subtitle={`${file?.name} · ${st.rows_read} ligne(s) lue(s)`} />
            <DataTable columns={cols} rows={preview.rows} rowKey={r => String(r.row)} empty="Le fichier ne contient aucun employé (les lignes d’exemple sont ignorées)." />
          </Card>
          <Card>
            <CardHeader title="3. Comptes de connexion" subtitle="Voulez-vous générer les comptes en même temps que l’import ?" />
            <div className="space-y-4 p-5">
              <Toggle checked={accounts} onChange={setAccounts} label="Créer les comptes de connexion maintenant"
                hint={st.accounts_eligible ? `${st.accounts_eligible} employé(s) en poste ont une adresse e-mail : chacun reçoit une invitation et choisit son mot de passe (lien valable 7 jours). Les autres sont importés sans compte.` : 'Aucune ligne n’a d’adresse e-mail exploitable : aucun compte ne pourra être créé maintenant.'} />
              {st.without_email > 0 && accounts && <p className="text-xs text-muted">{st.without_email} employé(s) sans e-mail seront importés sans compte ; ajoutez leur adresse plus tard pour les inviter.</p>}
              {!accounts && <p className="text-xs text-muted">Sans compte : les fiches sont créées. Vous pourrez inviter les employés plus tard, un par un ou en lot, depuis la liste.</p>}
              <div className="flex flex-wrap gap-2 border-t border-line pt-4">
                <Button icon={<CheckCircle2 className="size-4" />} loading={apply.isPending} disabled={!!st.errors || !st.rows_read} onClick={() => apply.mutate(false)}>{accounts ? 'Importer et créer les comptes' : 'Importer les employés'}</Button>
                {!!st.errors && <Button variant="secondary" loading={apply.isPending} disabled={st.errors >= st.rows_read} onClick={() => apply.mutate(true)}>Importer seulement les lignes valides</Button>}
                <Button variant="ghost" onClick={reset}>Annuler</Button>
              </div>
            </div>
          </Card>
        </>
      )}

      {done && (
        <Card>
          <CardHeader title="Import terminé" subtitle={`${done.created} créé(s), ${done.updated} mis à jour, ${done.unchanged} inchangé(s)${done.skipped_errors ? `, ${done.skipped_errors} ligne(s) en erreur ignorée(s)` : ''}.`} />
          <div className="space-y-4 p-5">
            {done.accounts ? <InviteSummary res={done.accounts} /> : <p className="text-sm text-muted">Aucun compte n’a été créé. Vous pouvez inviter les employés depuis la liste.</p>}
            <div className="flex gap-2"><Link to="/rh/employes"><Button>Voir les employés</Button></Link><Button variant="secondary" onClick={reset}>Importer un autre fichier</Button></div>
          </div>
        </Card>
      )}
    </div>
  )
}
