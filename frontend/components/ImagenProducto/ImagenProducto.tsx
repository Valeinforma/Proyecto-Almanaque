'use client';

// ============================================================
// components/ImagenProducto/ImagenProducto.tsx — FOTO DE CATÁLOGO
// ------------------------------------------------------------
// Muestra la foto de un servicio/repuesto. Si no hay URL o la
// imagen no carga (borrada del bucket, URL rota), cae a la
// imagen por defecto: en la tienda NUNCA queda un hueco.
// ============================================================

import { useState } from 'react';

export const PLACEHOLDER_PRODUCTO = '/placeholder-producto.svg';

interface ImagenProductoProps {
  src: string | null;
  alt: string;
  className?: string;
  lazy?: boolean;
}

export default function ImagenProducto({
  src,
  alt,
  className = '',
  lazy = true,
}: ImagenProductoProps) {
  // Guarda QUÉ url falló: si cambia `src`, se vuelve a intentar.
  const [fallida, setFallida] = useState<string | null>(null);
  const url = src && src !== fallida ? src : PLACEHOLDER_PRODUCTO;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- URL pública de Supabase Storage, fuera del optimizador de Next
    <img
      src={url}
      alt={alt}
      loading={lazy ? 'lazy' : undefined}
      onError={() => {
        if (src) setFallida(src);
      }}
      className={className}
    />
  );
}
