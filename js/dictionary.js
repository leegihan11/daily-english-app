/* 영한사전 찾기. 데이터는 dict/<낱말 앞 두 글자>.json이고 scripts/build_dict.py가 위키낱말사전으로 만든다
   (항목 형식도 그 파일 맨 위에 있다). 한 번 받은 조각은 메모리에 두고, 서비스 워커가 오프라인용으로 저장한다. */

const shards = new Map(); // 조각 이름 → Promise<{ 낱말: 항목 }>

/** build_dict.py의 key_of·shard_of와 같은 규칙. */
const keyOf = word => word.replace(/’/g, "'").toLowerCase();
const shardOf = key => key.slice(0, 2).padEnd(2, '_').replace(/[^a-z]/g, '_');

function loadShard(name) {
  if (!shards.has(name)) {
    const request = fetch(`dict/${name}.json`).then(response => {
      if (response.status === 404) return {}; // 이 글자로 시작하는 낱말이 없다
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    });
    request.catch(() => shards.delete(name)); // 실패한 조각은 다음에 다시 받는다
    shards.set(name, request);
  }
  return shards.get(name);
}

async function find(key) {
  return (await loadShard(shardOf(key)))[key] ?? null;
}

/**
 * 낱말의 사전 항목: { word, ipa, meanings: [[품사, [뜻]]], translations: [[품사, 영어 뜻풀이, 한국어]],
 * definitions: [[품사, [영어 뜻풀이]]], base, from }.
 * 변화형이면 원형 항목을 주고 from에 고른 낱말을 둔다. 사전에 없으면 null, 데이터를 받지 못하면 오류.
 */
export async function lookup(word) {
  const key = keyOf(word);
  const found = await find(key) ?? (key.endsWith("'s") ? await find(key.slice(0, -2)) : null); // 소유격 company's
  if (!found) return null;
  if (!found.m && !found.t && !found.e) return { ...await lookup(found.b), from: word }; // 원형에는 늘 뜻이 있다
  return {
    word: found.w ?? key, ipa: found.p ?? '', meanings: found.m ?? [], translations: found.t ?? [],
    definitions: found.e ?? [], base: found.b ?? '', from: '',
  };
}
