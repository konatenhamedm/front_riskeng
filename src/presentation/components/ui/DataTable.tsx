import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { EmptyState, TableSkeletonRows } from '@/components/ui/page-components'
import { Pagination as FrontWebPagination } from '@/components/ui/pagination'

export interface Column<T> {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  className?: string
  align?: 'right'
}

/** Tableau au style front-web : en-tête #082c40, lignes squelettes, état vide. */
export function DataTable<T>({ columns, rows, rowKey, loading, empty, onRowClick }: {
  columns: Column<T>[]; rows: T[] | undefined; rowKey: (r: T) => string | number; loading?: boolean
  empty?: ReactNode; onRowClick?: (r: T) => void
}) {
  const isAction = (c: Column<T>) => c.header === '' || c.header === 'Actions'
  const fields = columns.filter(c => !isAction(c))
  const [titleCol, ...otherCols] = fields
  const actionCols = columns.filter(isAction)
  return (
    <>
      {/* Mobile : une carte par ligne (lisible sans défilement horizontal) */}
      <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
        {loading && Array.from({ length: 4 }).map((_, i) => <div key={i} className="space-y-2 p-4"><div className="skeleton h-5 w-2/3" /><div className="skeleton h-4 w-full" /><div className="skeleton h-4 w-3/4" /></div>)}
        {!loading && rows?.length === 0 && <div className="px-4 py-12 text-center text-sm font-medium text-slate-600">{typeof empty === 'string' ? empty : 'Aucun résultat trouvé'}</div>}
        {!loading && rows?.map(r => (
          <div key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={cn('space-y-3 bg-white p-4', onRowClick && 'cursor-pointer active:bg-slate-50')}>
            {titleCol && <div className="text-[13px] text-slate-900">{titleCol.cell(r)}</div>}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {otherCols.map(c => (
                <div key={c.key} className="min-w-0 text-[13px] text-slate-900">
                  <dt className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">{typeof c.header === 'string' ? c.header : ''}</dt>
                  <dd className="min-w-0 break-words">{c.cell(r)}</dd>
                </div>
              ))}
            </dl>
            {actionCols.length > 0 && <div className="flex flex-wrap justify-end gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-800" onClick={e => e.stopPropagation()}>{actionCols.map(c => <div key={c.key}>{c.cell(r)}</div>)}</div>}
          </div>
        ))}
      </div>
      <div className="hidden min-h-[100px] overflow-x-auto md:block">
      <table className="w-full min-w-[640px] border-collapse text-left">
        <thead className="border-b border-[#12425a] bg-[#082c40]">
          <tr>
            {columns.map(c => (
              <th key={c.key} scope="col" className={cn('whitespace-nowrap border-r border-white/10 px-5 py-3.5 text-[12px] font-bold uppercase tracking-wider text-white last:border-r-0', c.align === 'right' && 'text-right', c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-50">
          {loading ? <TableSkeletonRows cols={columns.length} /> : rows?.length === 0 ? <EmptyState cols={columns.length} message={typeof empty === 'string' ? empty : 'Aucun résultat trouvé'} /> :
            rows?.map(r => (
              <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={cn('bg-white transition-colors even:bg-slate-50/40 hover:bg-sky-50/50', onRowClick && 'cursor-pointer')}>
                {columns.map(c => <td key={c.key} className={cn('border-b border-slate-100 px-5 py-3 align-middle text-[13px] text-slate-900', c.align === 'right' && 'text-right', c.className)}>{c.cell(r)}</td>)}
              </tr>
            ))}
        </tbody>
      </table>
      </div>
    </>
  )
}

/** Pagination « premium » du front-web (compteur, taille de page, numéros, aller à la page). */
export function Pagination({ page, count, pageSize, onPage, onPageSize }: {
  page: number; count: number; pageSize: number; onPage: (p: number) => void; onPageSize?: (n: number) => void
}) {
  if (count <= 0) return null
  return (
    <div className="border-t border-gray-100 bg-gray-50/40 p-3">
      <FrontWebPagination currentPage={page} totalItems={count} itemsPerPage={pageSize} onPageChange={onPage} onItemsPerPageChange={onPageSize} pageSizeOptions={[10, 20, 50, 100]} className="!border-0 !shadow-none !bg-transparent !p-0" />
    </div>
  )
}
