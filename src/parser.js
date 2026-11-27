/**
 * Parser konfigurasi berbasis placeholder environment variable.
 *
 * Mengenali pola:
 *   ${ NAMA_VAR | default }   -> gaya utama (contoh: Spring/Go config)
 *   ${NAMA_VAR:-default}      -> gaya shell / docker-compose
 *   ${NAMA_VAR:default}       -> gaya Spring
 *   ${NAMA_VAR}               -> tanpa default (nilai kosong)
 *
 * Yang diabaikan: baris komentar (#), komentar di akhir baris,
 * serta key YAML yang tidak berisi placeholder.
 */

const PLACEHOLDER =
  /\$\{\s*([A-Za-z_][A-Za-z0-9_.\-]*)\s*(?:(\||:-|:)\s*(.*?))?\s*\}/g;

/** Hapus komentar (#) yang berada di luar ${ ... } */
function stripComment(line) {
  let depth = 0;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '$' && line[i + 1] === '{') {
      depth++;
      i++;
      continue;
    }
    if (ch === '}' && depth > 0) {
      depth--;
      continue;
    }
    if (ch === '#' && depth === 0 && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

/** Ubah string jadi boolean/number bila memungkinkan */
function castValue(value) {
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value !== '' && /^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  return value;
}

/** Hapus tanda kutip pembungkus pada default, mis. "abc" atau 'abc' */
function unquote(value) {
  const m = value.match(/^(["'])(.*)\1$/);
  return m ? m[2] : value;
}

/**
 * @param {string} text  isi konfigurasi
 * @param {object} [options]
 * @param {boolean} [options.typeCast=false]  true/false/angka jadi tipe asli
 * @param {'first'|'last'} [options.duplicate='first']  nilai mana yang dipakai bila nama var dobel
 */
export function parseConfig(text, options = {}) {
  const { typeCast = false, duplicate = 'first' } = options;

  const entries = [];
  const warnings = [];
  const seen = new Map();
  const pathStack = []; // [{ indent, key }]

  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    if (/^\s*#/.test(rawLine) || rawLine.trim() === '') return;

    const line = stripComment(rawLine);

    // Lacak path YAML berdasarkan indentasi (app.otel.enable, dst.)
    const keyMatch = line.match(/^(\s*)(?:-\s+)?([^\s:#][^:#]*?)\s*:(?:\s|$)/);
    let currentPath = '';
    if (keyMatch) {
      const indent = keyMatch[1].length;
      while (pathStack.length && pathStack[pathStack.length - 1].indent >= indent) {
        pathStack.pop();
      }
      pathStack.push({ indent, key: keyMatch[2].trim() });
      currentPath = pathStack.map((p) => p.key).join('.');
    }

    PLACEHOLDER.lastIndex = 0;
    let m;
    while ((m = PLACEHOLDER.exec(line)) !== null) {
      const name = m[1];
      const raw = unquote((m[3] ?? '').trim());
      const value = typeCast ? castValue(raw) : raw;

      if (seen.has(name)) {
        const first = seen.get(name);
        warnings.push(
          `Variabel ${name} muncul lagi di baris ${lineNo} (pertama di baris ${first.line}). ` +
            `Dipakai nilai ${duplicate === 'first' ? 'pertama' : 'terakhir'}.`
        );
        if (duplicate === 'last') {
          first.value = value;
          first.path = currentPath;
          first.line = lineNo;
        }
        continue;
      }

      const entry = { name, value, path: currentPath, line: lineNo };
      seen.set(name, entry);
      entries.push(entry);
    }
  });

  const json = {};
  for (const e of entries) json[e.name] = e.value;

  const env = entries
    .map((e) => {
      const v = String(e.value);
      return /[\s#"'$]/.test(v) ? `${e.name}="${v.replace(/"/g, '\\"')}"` : `${e.name}=${v}`;
    })
    .join('\n');

  const stats = {
    total: entries.length,
    empty: entries.filter((e) => e.value === '').length,
    duplicates: warnings.length,
  };

  if (entries.length === 0 && String(text ?? '').trim() !== '') {
    warnings.push('Tidak ditemukan placeholder ${ VAR | default } pada teks.');
  }

  return { json, env, entries, stats, warnings };
}

