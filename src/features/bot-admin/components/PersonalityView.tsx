import { useRef, useState } from 'react';
import type { ServerPersonality } from '../types';
import { supabase } from '@/features/auth/lib/supabase';
import { useBotData } from '../lib/botApi';
import { relativeTime } from '../lib/activity';

export default function PersonalityView() {
  const { data: personality, loading, loadError, reload } =
    useBotData<ServerPersonality | null>('personality', null);
  const loadedOnce = useRef(false);
  if (!loading && !loadError) loadedOnce.current = true;

  const [learning, setLearning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function handleLearnNow() {
    if (!confirm('¿Reaprender ahora? Esto tarda entre 30 y 60 segundos.')) return;
    setLearning(true);
    setError(null);
    setSuccess(false);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/bot/personality', {
        method: 'POST',
        headers: session ? { Authorization: `Bearer ${session.access_token}` } : {},
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Error');
      // learnNow devuelve un estado ({ ok, reason }), no la personalidad.
      if (data.result?.ok === false) {
        throw new Error(
          data.result.reason ? `No se pudo reaprender: ${data.result.reason}` : 'No se pudo reaprender.',
        );
      }
      setSuccess(true);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLearning(false);
    }
  }

  if (loading) return <p className="adm-empty">Cargando…</p>;
  if (loadError && !loadedOnce.current) {
    return <p className="adm-error">No se pudieron cargar los datos: {loadError}</p>;
  }

  const feedback = (
    <>
      {error && <p className="adm-error" role="alert">{error}</p>}
      {loadError && loadedOnce.current && (
        <p className="adm-error" role="alert">No se pudo actualizar la personalidad: {loadError}</p>
      )}
      {success && <p className="text-[13px] text-[#4ade80]" role="status">Listo, el bot volvió a aprender.</p>}
    </>
  );

  if (!personality) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="adm-empty">Todavía no aprendió nada del server.</p>
        <button type="button" className="adm-btn" disabled={learning} onClick={() => void handleLearnNow()}>
          {learning ? 'Aprendiendo…' : 'Aprender ahora'}
        </button>
        <p className="adm-desc">Esto tarda entre 30 y 60 segundos.</p>
        {feedback}
      </div>
    );
  }

  const learnedAt = personality.lastLearnedAt;
  const lexicon = personality.lexicon ?? [];
  const examples = personality.exampleMessages ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p
            className="font-semibold"
            title={learnedAt ? new Date(learnedAt).toLocaleString('es-AR') : undefined}
          >
            {learnedAt ? `Aprendió ${relativeTime(learnedAt, Date.now())}` : 'Todavía no aprendió'}
          </p>
          <p className="adm-desc">{personality.sampleSize} mensajes de muestra</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <button type="button" className="adm-btn-ghost" disabled={learning} onClick={() => void handleLearnNow()}>
            {learning ? 'Aprendiendo…' : 'Reaprender ahora'}
          </button>
          <p className="adm-desc">Esto tarda entre 30 y 60 segundos.</p>
        </div>
      </div>

      {feedback}

      <section className="adm-card">
        <h2 className="mb-2">Notas de estilo</h2>
        <p className="whitespace-pre-wrap leading-relaxed">{personality.styleNotes}</p>
      </section>

      {personality.communityFacts && (
        <section className="adm-card">
          <h2 className="mb-2">Datos de la comunidad</h2>
          <p className="whitespace-pre-wrap leading-relaxed">{personality.communityFacts}</p>
        </section>
      )}

      <section>
        <h2 className="mb-2">Léxico ({lexicon.length})</h2>
        {lexicon.length === 0 ? (
          <p className="adm-empty">Todavía no hay términos.</p>
        ) : (
          <ul className="adm-mono flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#a3a3ad]">
            {lexicon.map((term) => <li key={term}>{term}</li>)}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2>Mensajes de ejemplo ({examples.length})</h2>
        {examples.length === 0 ? (
          <p className="adm-empty">Todavía no hay mensajes de ejemplo.</p>
        ) : (
          examples.map((msg, i) => (
            <div key={i} className="adm-card text-sm">{msg}</div>
          ))
        )}
      </section>
    </div>
  );
}
