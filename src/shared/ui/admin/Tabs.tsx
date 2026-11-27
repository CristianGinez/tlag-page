interface Tab<T extends string> {
  id: T;
  label: string;
  /** id del panel que muestra esta pestaña (para `aria-controls`). */
  controls?: string;
}

interface TabsProps<T extends string> {
  tabs: readonly Tab<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Nombre del grupo para lectores de pantalla. */
  label: string;
}

/** Pestañas internas de una sección del admin: botones con `aria-pressed`. Estilos en `admin.css` (`.adm-tabs`). */
export function Tabs<T extends string>({ tabs, value, onChange, label }: TabsProps<T>) {
  return (
    <div className="adm-tabs" role="group" aria-label={label}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          className="adm-tab"
          aria-pressed={t.id === value}
          aria-controls={t.controls}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
