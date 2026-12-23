import { Suspense } from 'react';
import { PaginaMensagens } from '@/modulos/mensagens/componentes/PaginaMensagens';

export default function Mensagens() {
  return (
    <Suspense>
      <PaginaMensagens />
    </Suspense>
  );
}
