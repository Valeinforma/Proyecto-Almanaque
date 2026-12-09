'use client';

import { useParams } from 'next/navigation';
import RemitoDetalle from '@/components/RemitoDetalle/RemitoDetalle';

export default function RemitoPage() {
  const params = useParams<{ id: string }>();
  return <RemitoDetalle id={Number(params.id)} />;
}
