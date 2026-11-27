interface ToggleProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}

/** Interruptor del admin (30×17 px). Los estilos están en `admin.css` (`.adm-toggle`). */
export function Toggle({ checked, onChange, label, disabled = false }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="adm-toggle"
      onClick={() => onChange(!checked)}
    />
  );
}
