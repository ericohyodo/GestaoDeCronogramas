'use client';

import { LogDeEmails } from '@/modulos/email/componentes/LogDeEmails';
import { useSessaoStore } from '@/modulos/usuarios/store/use-sessao-store';

/** Menu Gestão de Projetos → E-mails enviados: log dos e-mails das atividades de projeto. */
export default function EmailsDeProjetos() {
  const administrador = useSessaoStore((estado) => estado.sessao?.usuario?.perfil === 'administrador');
  return <LogDeEmails segmento="projetos" administrador={administrador} />;
}
