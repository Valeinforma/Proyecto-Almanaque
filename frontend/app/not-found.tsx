import type { Metadata } from 'next';
import NoEncontrada from '@/components/NoEncontrada/NoEncontrada';

export const metadata: Metadata = {
  title: 'Página no encontrada · TechFix Manager',
};

export default function NotFound() {
  return <NoEncontrada />;
}
