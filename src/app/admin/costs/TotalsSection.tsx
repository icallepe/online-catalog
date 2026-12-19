'use client';

import { useMemo } from 'react';
import type { Product } from '@/features/products/types';
import {
  UNIT_LABEL,
  groupCosts,
  productTotalCost,
  type CostUnit,
  type FixedCost,
} from '@/features/costs/types';
import { Th, formatCOP, formatQty } from './shared';

/* ══════════════════════════════════════════════════════════
   SECCIÓN: TOTALES POR CONCEPTO
   Junta lo que tenga el mismo nombre en todos los productos y lo suma.
══════════════════════════════════════════════════════════ */

export default function TotalsSection({
  products,
  fixedCosts,
}: {
  products: Product[];
  fixedCosts: FixedCost[];
}) {
  const groups = useMemo(() => groupCosts(products, fixedCosts), [products, fixedCosts]);
  const totalCost = products.reduce((sum, p) => sum + productTotalCost(p, fixedCosts), 0);

  return (
    <section className="space-y-4">
      <p className="font-sans text-xs text-muted">
        El sistema junta lo que tenga el mismo nombre en todos los productos (sin importar
        mayúsculas ni tildes) y lo suma. Los costos constantes se multiplican por el número de
        prendas a las que aplican. Total de costos de todos los productos:{' '}
        <span className="text-soft-black">{formatCOP(totalCost)}</span>.
      </p>

      {groups.length === 0 ? (
        <p className="font-sans text-sm text-muted">
          Aún no hay costos. Cuando agregues costos a tus productos, aquí verás cuánto llevas
          gastado en cada tela, material o costo constante.
        </p>
      ) : (
        <div className="bg-white shadow-sm overflow-x-auto">
          <table className="w-full min-w-[640px]">
            <thead className="bg-[#f7f5f2]">
              <tr>
                <th className={`${Th} text-left`}>Concepto</th>
                <th className={`${Th} text-center`}>Productos</th>
                <th className={`${Th} text-right`}>Cantidad</th>
                <th className={`${Th} text-right`}>Promedio por unidad</th>
                <th className={`${Th} text-right`}>Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {groups.map((g) => {
                const units = Object.entries(g.quantities) as [
                  CostUnit,
                  { qty: number; total: number },
                ][];
                return (
                  <tr key={g.key}>
                    <td className="px-4 py-3 font-sans text-sm text-soft-black">
                      {g.name}
                      {g.constant && (
                        <span className="ml-2 font-sans text-xs uppercase tracking-widest text-muted">
                          Constante
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-sans text-sm text-muted">
                      {g.products}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                      {units.length
                        ? units.map(([u, v]) => `${formatQty(v.qty)} ${UNIT_LABEL[u]}`).join(' · ')
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm text-muted">
                      {units.length
                        ? units
                            .map(([u, v]) => `${formatCOP(v.total / v.qty)}/${UNIT_LABEL[u]}`)
                            .join(' · ')
                        : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                      {formatCOP(g.total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-[#f7f5f2]">
              <tr>
                <td colSpan={4} className={`${Th} text-right`}>
                  Total de todos los costos
                </td>
                <td className="px-4 py-3 text-right font-sans text-sm text-soft-black">
                  {formatCOP(groups.reduce((sum, g) => sum + g.total, 0))}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
