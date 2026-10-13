'use client';

import { useState, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import { type ProductDef } from '@/features/product/domain/product.schema';
import { normalizeForSearch } from '@/lib/utils';

interface UseCatalogFiltersProps {
  products: ProductDef[];
  itemsPerPage: number;
}

export type CatalogSortBy = 'default' | 'price_asc' | 'price_desc' | 'most_viewed';

/**
 * Valor sentinela de `selectedCategory` para "TODOS LOS PRODUCTOS" — a diferencia de HOME
 * (`null`, solo destacados) o de una categoría puntual, muestra el catálogo completo sin
 * restricción, funcionando como buscador general sobre todo lo publicado. Es la categoría con
 * la que arranca el sitio, y en orden "Relevancia" lista primero los destacados.
 */
export const ALL_PRODUCTS_ID = '__todos__';

/** Categoría con la que se recibe al visitante (y a la que vuelven "Quitar filtros" / la X del chip). */
export const DEFAULT_CATEGORY = ALL_PRODUCTS_ID;

/** Recuerda en qué categoría/página estaba el usuario dentro de la misma pestaña, para que
 * volver desde la ficha de producto (o con el botón atrás del navegador) no lo mande siempre
 * a la categoría inicial página 1. Solo categoría+página, no el resto de los filtros — es lo que se pidió.
 * v2: desde que la categoría inicial pasó de HOME a "Todos los productos" (un `null` guardado ahora significa HOME elegido a mano). */
const CATALOG_FILTERS_STORAGE_KEY = 'catalog-filters-v2';

export function useCatalogFilters({ products, itemsPerPage }: UseCatalogFiltersProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(DEFAULT_CATEGORY);
  const [minPrice, setMinPrice] = useState<string>('');
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sortBy, setSortBy] = useState<CatalogSortBy>('default');
  const [page, setPage] = useState(1);

  // Use deferred value for search to keep the input snappy
  const deferredSearch = useDeferredValue(search);

  // Restaura categoría/página guardadas de una visita anterior en esta pestaña (una sola vez al
  // montar). El efecto de abajo resetea la página cada vez que cambia la categoría — y cambiarla
  // acá para restaurar dispara ese mismo efecto una vez de más, pisando la página restaurada. En
  // vez de usar un timer (nada garantiza que corra antes de que React vuelva a renderizar), contamos
  // exactamente cuántos disparos hay que ignorar: el del montaje en sí, más uno extra únicamente si
  // la categoría restaurada difiere de la inicial (que es la única de las dos que ese efecto observa).
  const resetPageSkipsRef = useRef(1);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(CATALOG_FILTERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { category?: string | null; page?: number };
        // `null` también se restaura: es HOME elegido a mano, distinto de la categoría inicial.
        if (parsed.category !== undefined && parsed.category !== DEFAULT_CATEGORY) {
          resetPageSkipsRef.current = 2;
          setSelectedCategory(parsed.category);
        }
        if (parsed.page) setPage(parsed.page);
      }
    } catch {
      // sessionStorage no disponible (navegación privada, etc.) — seguimos con los valores por defecto.
    }
  }, []);

  // Reset page when filters change (salvo los disparos causados por el restore de arriba)
  useEffect(() => {
    if (resetPageSkipsRef.current > 0) {
      resetPageSkipsRef.current -= 1;
      return;
    }
    setPage(1);
  }, [deferredSearch, selectedCategory, minPrice, maxPrice, sortBy]);

  // Guarda categoría/página actuales para la próxima vez que se entre a esta pantalla.
  useEffect(() => {
    try {
      sessionStorage.setItem(CATALOG_FILTERS_STORAGE_KEY, JSON.stringify({ category: selectedCategory, page }));
    } catch {
      // no-op
    }
  }, [selectedCategory, page]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      // 1. Search filter (Fuzzy)
      const searchTerms = normalizeForSearch(deferredSearch).split(/\s+/).filter(Boolean);

      const combinedText = normalizeForSearch(`${p.device?.name || ''} ${p.device?.brand || ''} ${p.description || ''}`);
      const matchesSearch = searchTerms.every((term) => combinedText.includes(term));

      // 2. Category filter — sin categoría seleccionada estamos en "HOME": solo destacados.
      // ALL_PRODUCTS_ID ("TODOS LOS PRODUCTOS") no filtra por categoría/destacado: es el buscador general.
      const matchesCategory = selectedCategory === null ? !!p.featuredAt : selectedCategory === ALL_PRODUCTS_ID ? true : p.device?.category === selectedCategory;

      // 3. Price range filter
      const price = p.salePrice;
      const min = minPrice ? parseFloat(minPrice) : 0;
      const max = maxPrice ? parseFloat(maxPrice) : Infinity;
      const matchesPrice = price >= min && price <= max;

      return matchesSearch && matchesCategory && matchesPrice;
    });
  }, [products, deferredSearch, selectedCategory, minPrice, maxPrice]);

  const sortedProducts = useMemo(() => {
    if (sortBy === 'price_asc') return [...filteredProducts].sort((a, b) => a.salePrice - b.salePrice);
    if (sortBy === 'price_desc') return [...filteredProducts].sort((a, b) => b.salePrice - a.salePrice);
    if (sortBy === 'most_viewed') return [...filteredProducts].sort((a, b) => (b.viewCount ?? 0) - (a.viewCount ?? 0));
    // Orden "Relevancia":
    // - HOME: respeta el curado del admin — el último producto marcado como destacado aparece primero.
    // - "Todos los productos": primero los destacados (en ese mismo orden de HOME), después el resto con stock primero.
    // - Una categoría normal: en stock primero.
    const byFeaturedAt = (a: ProductDef, b: ProductDef) => new Date(b.featuredAt ?? 0).getTime() - new Date(a.featuredAt ?? 0).getTime();
    const inStockFirst = (a: ProductDef, b: ProductDef) => {
      if (a.stock > 0 && b.stock <= 0) return -1;
      if (a.stock <= 0 && b.stock > 0) return 1;
      return 0;
    };
    if (selectedCategory === null) return [...filteredProducts].sort(byFeaturedAt);
    if (selectedCategory === ALL_PRODUCTS_ID) {
      return [...filteredProducts].sort((a, b) => {
        if (!!a.featuredAt !== !!b.featuredAt) return a.featuredAt ? -1 : 1;
        return a.featuredAt ? byFeaturedAt(a, b) : inStockFirst(a, b);
      });
    }
    return [...filteredProducts].sort(inStockFirst);
  }, [filteredProducts, sortBy, selectedCategory]);

  const totalPages = Math.ceil(sortedProducts.length / itemsPerPage);
  const paginatedProducts = sortedProducts.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  const clearFilters = () => {
    setSearch('');
    setSelectedCategory(DEFAULT_CATEGORY);
    setMinPrice('');
    setMaxPrice('');
    setSortBy('default');
  };

  return {
    search,
    setSearch,
    selectedCategory,
    setSelectedCategory,
    minPrice,
    setMinPrice,
    maxPrice,
    setMaxPrice,
    sortBy,
    setSortBy,
    page,
    setPage,
    totalPages,
    paginatedProducts,
    totalResults: sortedProducts.length,
    clearFilters,
    isFiltered: !!(search || selectedCategory !== DEFAULT_CATEGORY || minPrice || maxPrice),
  };
}
