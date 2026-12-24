import type { ReactNode } from 'react';

export function Panel({ id, tone, className, children }: { id: string; tone: 'green' | 'white'; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={`panel ${tone}${className ? ` ${className}` : ''}`}>
      {children}
    </section>
  );
}
