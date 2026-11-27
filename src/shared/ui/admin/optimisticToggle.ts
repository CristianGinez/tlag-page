/**
 * Aplica `next` al instante y guarda. Si guardar falla, vuelve a `current` y devuelve el error
 * para mostrarlo en la fila.
 */
export async function optimisticToggle<T>(
  current: T,
  next: T,
  save: () => Promise<void>,
  apply: (v: T) => void,
): Promise<{ ok: true } | { ok: false; error: string }> {
  apply(next);
  try {
    await save();
    return { ok: true };
  } catch (e) {
    apply(current);
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
