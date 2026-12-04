'use client';

import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { loginSchema, LoginInput } from '@/features/auth/domain/auth.schema';
import { loginAction } from '@/features/auth/actions/auth.actions';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { touchAdminActivity } from '@/features/auth/ui/admin-idle-logout';

export default function LoginPage() {
  const router = useRouter();
  const loginState = useAuthStore((state) => state.loginState);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [inactivityNotice, setInactivityNotice] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('reason') === 'inactivity') {
      setInactivityNotice(true);
    }
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginInput) => {
    setGlobalError(null);
    const result = await loginAction(data);

    if (result.success && result.user) {
      if (result.user.role === 'admin') {
        touchAdminActivity();
      }
      loginState(result.user);
      router.push('/');
    } else {
      setGlobalError(result.message || 'Error al iniciar sesión');
    }
  };

  return (
    <div className='w-full max-w-md bg-white dark:bg-zinc-900 rounded-xl shadow-lg border border-zinc-200 dark:border-zinc-800 p-8'>
      <div className='flex flex-col items-center mb-8'>
        <div className='w-16 h-16 rounded-full overflow-hidden border border-zinc-200 dark:border-zinc-700 shadow-sm mb-4'>
          <img
            src='/LAN_icono.jpg'
            alt='LAN Soluciones'
            className='w-full h-full object-cover'
          />
        </div>
        <h2 className='text-2xl font-bold text-zinc-900 dark:text-zinc-100'>Bienvenido</h2>
        <p className='text-zinc-500 dark:text-zinc-400 text-sm mt-1 text-center'>Inicia sesión para acceder a tu sistema de gestión.</p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className='space-y-5'
        noValidate
      >
        {inactivityNotice && (
          <div className='p-3 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold text-sm rounded-lg text-center border border-amber-200 dark:border-amber-900/40'>
            Tu sesión se cerró automáticamente tras 10 minutos de inactividad.
          </div>
        )}

        {globalError && <div className='p-3 bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 font-semibold text-sm rounded-lg text-center border border-red-200 dark:border-red-900/40'>{globalError}</div>}

        <div>
          <label
            htmlFor='username'
            className='block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1'
          >
            Usuario
          </label>
          <input
            id='username'
            type='text'
            {...register('username')}
            autoComplete='username'
            className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-zinc-500 focus:outline-none transition-colors dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-100 ${errors.username ? 'border-zinc-500 focus:ring-zinc-500' : 'border-zinc-300 dark:border-zinc-700'}`}
            placeholder='Ingresa tu usuario'
          />
          {errors.username && <p className='text-zinc-500 text-xs mt-1'>{errors.username.message}</p>}
        </div>

        <div>
          <label
            htmlFor='password'
            className='block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1'
          >
            Contraseña
          </label>
          <input
            id='password'
            type='password'
            {...register('password')}
            autoComplete='current-password'
            className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-zinc-500 focus:outline-none transition-colors dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-100 ${errors.password ? 'border-zinc-500 focus:ring-zinc-500' : 'border-zinc-300 dark:border-zinc-700'}`}
            placeholder='••••••••'
          />
          {errors.password && <p className='text-zinc-500 text-xs mt-1'>{errors.password.message}</p>}
        </div>

        <button
          type='submit'
          disabled={isSubmitting}
          className='w-full bg-black hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed'
        >
          {isSubmitting ? 'Iniciando sesión...' : 'Iniciar Sesión'}
        </button>
      </form>
    </div>
  );
}
