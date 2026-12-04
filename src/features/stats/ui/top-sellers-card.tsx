import { Users } from 'lucide-react';
import type { TopSellerItem } from '@/features/stats/actions/stats.actions';

type TopSellersCardProps = {
  sellers: TopSellerItem[];
};

export function TopSellersCard({ sellers }: TopSellersCardProps) {
  return (
    <div className='lg:col-span-12 max-h-[360px] bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-sm overflow-hidden flex flex-col'>
      <div className='px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex items-center justify-between shrink-0'>
        <h3 className='font-black flex items-center gap-2 text-zinc-900 dark:text-zinc-100'>
          <Users className='w-5 h-5 text-zinc-500' /> Vendedores con Mayor Rendimiento
        </h3>
        <span className='text-xs font-bold text-zinc-400 uppercase tracking-widest'>Últimos Datos</span>
      </div>
      <div className='p-0 overflow-x-auto overflow-y-auto flex-1 custom-scrollbar'>
        <table className='w-full text-[17px] text-left text-zinc-600 dark:text-zinc-400'>
          <thead className='sticky top-0 z-10 text-sm uppercase bg-zinc-50 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 shadow-sm'>
            <tr className='text-left text-sm font-black text-zinc-400 uppercase tracking-widest border-b border-zinc-200 dark:border-zinc-800'>
              <th className='px-6 py-3.5 w-[45%]'>Perfil Vendedor</th>
              <th className='px-4 py-3.5 w-[20%] text-center'>Ventas</th>
              <th className='px-4 py-3.5 w-[35%] text-center'>Importe Generado</th>
            </tr>
          </thead>
          <tbody className='divide-y divide-zinc-100 dark:divide-zinc-800'>
            {sellers.map((seller, idx) => (
              <tr
                key={`${seller.username}-${idx}`}
                className='hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors'
              >
                <td className='px-6 py-4 flex items-center gap-3'>
                  <div className='w-9 h-9 shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-500/20 flex items-center justify-center text-zinc-600 font-bold'>
                    {seller.username[0].toUpperCase()}
                  </div>
                  <div className='min-w-0'>
                    <p
                      className='font-bold text-zinc-900 dark:text-zinc-100 truncate'
                      title={seller.username}
                    >
                      {seller.username}
                    </p>
                    <p className='text-xs font-bold text-zinc-400 uppercase tracking-tighter truncate'>Responsable de Ventas</p>
                  </div>
                </td>
                <td className='px-4 py-4 text-center font-black text-[17px] text-zinc-700 dark:text-zinc-300'>{seller.count}</td>
                <td className='px-4 py-4 text-center font-black text-zinc-600 text-[16px]'>${seller.total.toLocaleString('es-AR')}</td>
              </tr>
            ))}
            {sellers.length === 0 && (
              <tr>
                <td
                  colSpan={3}
                  className='px-8 py-10 text-center text-zinc-400 font-bold uppercase text-[10px]'
                >
                  No hay transacciones en el periodo
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
