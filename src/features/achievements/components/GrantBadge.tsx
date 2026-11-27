import { useState } from 'react';
import { supabase } from '@/features/auth/lib/supabase';

export interface CatalogBadge {
  slug: string;
  name: string;
  rarity: string;
}

interface Props {
  catalog: CatalogBadge[];
}

export default function GrantBadge({ catalog }: Props) {
  const [email, setEmail] = useState('');
  const [slug, setSlug] = useState(catalog[0]?.slug ?? '');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ text: string; error: boolean } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const target = email.trim();
    if (!target || !slug) {
      setResult({ text: 'Completa ambos campos.', error: true });
      return;
    }
    setSending(true);
    setResult(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/admin/grant-badge', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({ target_email: target, badge_slug: slug }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setResult({ text: `Logro "${slug}" otorgado a ${data.granted_to ?? target}.`, error: false });
      } else {
        setResult({ text: data.error || 'Error al otorgar.', error: true });
      }
    } catch {
      setResult({ text: 'Error de red.', error: true });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <section className="flex flex-col gap-3" aria-labelledby="logros-catalogo">
        <h2 id="logros-catalogo">Catálogo</h2>
        {catalog.length === 0 ? (
          <p className="adm-empty">Todavía no hay logros.</p>
        ) : (
          <ul className="adm-card py-0">
            {catalog.map((b) => (
              <li key={b.slug} className="adm-row">
                <span className="min-w-0 flex-1 truncate">{b.name}</span>
                <span className="adm-mono">{b.slug}</span>
                <span className="adm-label">{b.rarity}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="logros-otorgar">
        <h2 id="logros-otorgar">Otorgar un logro</h2>
        <form onSubmit={(e) => void handleSubmit(e)} className="adm-card flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="adm-label">Correo del usuario</span>
            <input
              type="email"
              className="adm-input"
              placeholder="usuario@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={sending}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="adm-label">Logro</span>
            <select
              className="adm-input"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              disabled={sending}
            >
              {catalog.map((b) => (
                <option key={b.slug} value={b.slug}>{b.slug} — {b.name}</option>
              ))}
            </select>
          </label>
          <div>
            <button type="submit" className="adm-btn" disabled={sending}>
              {sending ? 'Otorgando…' : 'Otorgar'}
            </button>
          </div>
          {result && (
            <p
              className={result.error ? 'adm-error' : 'text-sm text-[#4ade80]'}
              role={result.error ? 'alert' : 'status'}
            >
              {result.text}
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
