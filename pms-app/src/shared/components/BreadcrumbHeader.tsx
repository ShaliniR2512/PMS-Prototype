/* Re-creation of the app's BreadcrumbHeader (PrimeReact BreadCrumb + right-side slot). */
import type { ReactNode } from 'react'
import { BreadCrumb } from 'primereact/breadcrumb'
import { useNavigate } from 'react-router-dom'

export interface Crumb { label: string; to?: string }

export function BreadcrumbHeader({ items, right }: { items: Crumb[]; right?: ReactNode }) {
  const nav = useNavigate()
  const model = items.map((c) => ({
    label: c.label,
    command: c.to ? () => nav(c.to!) : undefined,
    url: undefined,
  }))
  return (
    <div className="breadcrumb-header-container">
      <div className="breadcrumb-header-left">
        <BreadCrumb model={model} className="custom-breadcrumb mt-05" />
      </div>
      <div className="breadcrumb-header-right">{right}</div>
    </div>
  )
}
