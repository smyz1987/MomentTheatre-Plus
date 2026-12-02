// Keep each character's manual choices while seeding newly linked lorebooks once.
export function syncCharacterBooks(settings, detail) {
  const selection = () => JSON.stringify([settings.bookCharacter, settings.books, settings.characterBooks]);
  const before = selection();
  const previous = settings.bookCharacter || '', key = detail.key || '';
  const records = { ...settings.characterBooks };
  if (previous) records[previous] = { ...(records[previous] || { linked:[] }), selected:[...settings.books] };
  const old = Object.hasOwn(records, key) ? records[key] : null;
  const linked = [...new Set(detail.books || [])];
  const previousLinked = records[previous]?.linked || [];
  let base = old?.selected || settings.books.filter(name => !previousLinked.includes(name));
  if (old) {
    // 没打开角色时保存的手动勾选不会进任何角色档案；角色识别后旧档案会整体顶掉它们。
    // 凡是不属于任何角色档案（手动或卡联）的书都视为无主手动选择，合并时保住。
    const ownedByCharacters = new Set(Object.values(records).flatMap(record => [...(record?.selected || []), ...(record?.linked || [])]));
    const manual = settings.books.filter(name => !base.includes(name) && !ownedByCharacters.has(name));
    base = [...new Set([...base, ...manual])];
  }
  const removed = (old?.linked || []).filter(name => !linked.includes(name));
  settings.books = [...new Set([...base.filter(name => !removed.includes(name)), ...linked.filter(name => !old?.linked?.includes(name))])];
  settings.bookCharacter = key;
  if (key) records[key] = { selected:[...settings.books], linked };
  settings.characterBooks = records;
  return before !== selection();
}
