'use client';

import { LogDeEmails } from '@/modulos/email/componentes/LogDeEmails';
import { useSessaoStore } from '@/modulos/usuarios/store/use-sessao-store';

/** Menu Gestão AVs → E-mails enviados: log dos e-mails automáticos de AVs/SDs. */
export default function EmailsDasAvs() {
  const administrador = useSessaoStore((estado) => estado.sessao?.usuario?.perfil === 'administrador');
  return <LogDeEmails segmento="av" administrador={administrador} />;
}
