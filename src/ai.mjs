// AI 활용 내용. content/ai.json을 고치면 앱을 다시 켜지 않아도 화면에 나온다
import { readFileSync, statSync } from 'node:fs';

export function aiSource(file) {
  let made = { mark: null, data: null };
  return {
    refresh() {}, // 볼 때마다 파일이 바뀌었는지 확인하므로 따로 읽을 것이 없다
    view() {
      let error = null;
      try {
        const mark = statSync(file).mtimeMs;
        if (mark !== made.mark) made = { mark, data: { at: new Date(mark).toISOString(), ...JSON.parse(readFileSync(file, 'utf8')) } };
      } catch (e) { error = 'AI 활용 내용을 읽지 못했습니다. ' + e.message; }
      return { data: made.data, busy: false, error, ready: true };
    },
  };
}
