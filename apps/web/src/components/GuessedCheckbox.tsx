import { useEffect } from 'react';

export function GuessedCheckbox({
  guessed,
  locked,
  onChange,
}: {
  guessed: boolean;
  locked: boolean;
  onChange: (guessed: boolean) => void;
}) {
  useEffect(() => {
    if (locked) {
      return;
    }
    function onKey(event: KeyboardEvent): void {
      if (event.key !== 'g' && event.key !== 'G') {
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (isTextEntry(event.target)) {
        return;
      }
      event.preventDefault();
      onChange(!guessed);
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [guessed, locked, onChange]);

  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      <input
        type="checkbox"
        checked={guessed}
        disabled={locked}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
      />
      I guessed
    </label>
  );
}

function isTextEntry(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable || target.tagName === 'TEXTAREA') {
    return true;
  }
  if (target.tagName !== 'INPUT') {
    return false;
  }
  const type = (target as HTMLInputElement).type;
  return type !== 'checkbox' && type !== 'radio';
}
