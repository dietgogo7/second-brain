import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { dueAt, reason } from './clock.mjs';

// 읽어 온 값을 파일에 보관한다. 화면에는 보관한 값을 바로 주고, 오래됐으면 뒤에서 새로 읽는다. 화면을 열지 않는 동안에는 src/clock.mjs가 keep을 부른다. 읽기에 실패해도 보관한 값은 지우지 않는다.
export function source({ file, maxAge, read, ready = () => true }) {
  let saved = null, busy = null, error = null, tried = 0;
  try { saved = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') error = '보관한 데이터를 읽지 못했습니다. 새로 읽어 오면 고쳐집니다.'; }
  const refresh = () => busy ??= (async () => {
    tried = Date.now();
    await null;
    try {
      const next = { at: new Date().toISOString(), ...await read() };
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file + '.tmp', JSON.stringify(next)); renameSync(file + '.tmp', file);
      saved = next; error = null;
    } catch (e) { error = reason(e); } finally { busy = null; }
  })();
  const due = () => dueAt({ at: saved?.at, tried, maxAge, failed: !!error });
  const keep = () => { if (ready() && !busy && Date.now() > due()) refresh(); };
  return {
    refresh, keep,
    view() {
      keep();
      return { data: saved, busy: !!busy, error, ready: ready(), next: ready() ? new Date(due()).toISOString() : null };
    },
  };
}
