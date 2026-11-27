import { useState } from 'react';
import { supabase } from '@/features/auth/lib/supabase';

// Mismo corte que la API: una nota por línea no vacía.
const splitNotes = (notes: string) => notes.split('\n').map((l) => l.trim()).filter(Boolean);

export default function ChangelogForm() {
  const [version, setVersion] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ text: string; error: boolean } | null>(null);

  const changes = splitNotes(notes);
  const cleanVersion = version.trim();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setStatus(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setStatus({ text: 'Tu sesión expiró. Vuelve a iniciar sesión.', error: true });
        return;
      }
      const res = await fetch('/api/admin/changelog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ version, notes, imageUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ text: data.error ?? `Error ${res.status}`, error: true });
        return;
      }
      setStatus({ text: 'Enviado a Discord y publicado en la web.', error: false });
      setVersion('');
      setImageUrl('');
      setNotes('');
    } catch (err) {
      setStatus({ text: err instanceof Error ? err.message : String(err), error: true });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex max-w-xl flex-col gap-8">
      <form onSubmit={(e) => void handleSubmit(e)} className="adm-card flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="adm-label">Versión</span>
          <input
            type="text"
            className="adm-input"
            placeholder="1.0.0"
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            disabled={sending}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="adm-label">Imagen del banner (opcional)</span>
          <input
            type="url"
            className="adm-input"
            placeholder="https://..."
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            disabled={sending}
          />
          <span className="adm-desc">Pega el enlace de una imagen para que salga grande debajo del texto.</span>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="adm-label">Notas de la actualización (una por línea)</span>
          <textarea
            rows={6}
            className="adm-input"
            placeholder={'Nueva función de votos\nCorrección de errores\nMejoras visuales'}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            disabled={sending}
          />
        </label>
        <div>
          <button type="submit" className="adm-btn" disabled={sending}>
            {sending ? 'Publicando…' : 'Publicar en Discord'}
          </button>
        </div>
        {status && (
          <p
            className={status.error ? 'adm-error' : 'text-sm text-[#4ade80]'}
            role={status.error ? 'alert' : 'status'}
          >
            {status.text}
          </p>
        )}
      </form>

      <section className="flex flex-col gap-3" aria-labelledby="changelog-preview">
        <h2 id="changelog-preview">Vista previa</h2>
        <div className="adm-card flex flex-col gap-2">
          <h3>{cleanVersion ? `Actualización v${cleanVersion}` : 'Actualización'}</h3>
          {changes.length === 0 ? (
            <p className="adm-empty">Las notas aparecerán aquí.</p>
          ) : (
            <ul className="list-disc pl-5 text-sm text-[#a3a3ad]">
              {changes.map((c, i) => <li key={i}>{c}</li>)}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
