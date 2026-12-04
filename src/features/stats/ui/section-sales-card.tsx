import type { LucideIcon } from 'lucide-react';
import type { SectionSaleItem } from '@/features/stats/actions/stats.actions';

type SectionSalesCardProps = {
  title: string;
  icon: LucideIcon;
  sales: SectionSaleItem[];
  emptyMessage: string;
};

export function SectionSalesCard({ title, icon: Icon, sales, emptyMessage }: SectionSalesCardProps) {
  return (
    <div className='lg:col-span-6 h-[480px] bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col'>
      <div className='p-6 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex items-center justify-between shrink-0'>
        <h3 className='font-black flex items-center gap-2 text-zinc-900 dark:text-zinc-100'>
          <Icon className='w-5 h-5 text-zinc-500' /> {title}
        </h3>
        <span className='text-xs font-bold text-zinc-400 uppercase tracking-widest'>Últimos Datos</span>
      </div>
      <div className='p-0 overflow-x-auto overflow-y-auto flex-1 custom-scrollbar'>
        <table className='w-full text-[15px] text-left text-zinc-600 dark:text-zinc-400'>
          <thead className='sticky top-0 z-10 text-sm uppercase bg-zinc-50 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 shadow-sm'>
            <tr className='text-left text-sm font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-200 dark:border-zinc-800'>
              <th className='px-6 py-4'>Producto</th>
              <th className='px-6 py-4'>Vendedor</th>
              <th className='px-6 py-4 text-right'>Monto</th>
            </tr>
          </thead>
          <tbody className='divide-y divide-zinc-100 dark:divide-zinc-800'>
            {sales.map((sale, idx) => (
              <tr
                key={`${sale.productLabel}-${idx}`}
                className='hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors'
              >
                <td
                  className='px-6 py-4 font-bold text-zinc-900 dark:text-zinc-100 max-w-[200px] truncate'
                  title={sale.productLabel}
                >
                  {sale.productLabel}
                </td>
                <td
                  className='px-6 py-4 max-w-[120px] truncate'
                  title={sale.vendorUsername}
                >
                  {sale.vendorUsername}
                </td>
                <td className='px-6 py-4 text-right font-black text-zinc-600 text-[16px]'>${sale.amount.toLocaleString('es-AR')}</td>
              </tr>
            ))}
            {sales.length === 0 && (
              <tr>
                <td
                  colSpan={3}
                  className='px-8 py-10 text-center text-zinc-400 font-bold uppercase text-[10px]'
                >
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
