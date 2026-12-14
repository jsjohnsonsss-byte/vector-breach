const KEY = 'vb.chat.filter.v1';

/** Базовый набор грубых слов; список расширяется через настройки. */
const DEFAULTS = ['дурак', 'идиот', 'тупица', 'кретин', 'болван', 'олух'];

function loadList(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return DEFAULTS.slice();

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULTS.slice();

    const out: string[] = [];
    for (const item of parsed) {
      if (typeof item === 'string' && item.length > 0) out.push(item.toLowerCase());
    }

    return out.length === 0 ? DEFAULTS.slice() : out;
  } catch {
    return DEFAULTS.slice();
  }
}

let cached: string[] | null = null;

function words(): string[] {
  if (cached === null) cached = loadList();
  return cached;
}

export function invalidateFilter(): void {
  cached = null;
}

/**
 * Заменяет найденные слова звёздочками, сохраняя длину и остальной текст.
 * Сравнение без учёта регистра, исходная строка не портится.
 */
export function filterText(text: string): string {
  const list = words();
  let result = text;

  for (const word of list) {
    let from = 0;

    for (;;) {
      const idx = result.toLowerCase().indexOf(word, from);
      if (idx < 0) break;

      const masked = '*'.repeat(word.length);
      result = result.slice(0, idx) + masked + result.slice(idx + word.length);
      from = idx + masked.length;
    }
  }

  return result;
}
