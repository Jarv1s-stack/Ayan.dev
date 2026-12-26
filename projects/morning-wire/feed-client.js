// GitHub Pages has no server functions. Read the public Hacker News API directly.
async function loadPublicFeed() {
  const base = 'https://hacker-news.firebaseio.com/v0/';
  const options = { signal: AbortSignal.timeout(12000) };
  const response = await fetch(base + 'topstories.json', options);
  if (!response.ok) throw new Error('The public feed is unavailable.');
  const ids = (await response.json()).slice(0, 10);
  const stories = await Promise.all(ids.map(async id => {
    try {
      const itemResponse = await fetch(base + 'item/' + id + '.json', options);
      if (!itemResponse.ok) return null;
      const item = await itemResponse.json();
      if (!item?.title || item.deleted || item.dead) return null;
      const link = item.url || 'https://news.ycombinator.com/item?id=' + id;
      if (!['https:', 'http:'].includes(new URL(link).protocol)) return null;
      return { title: item.title, link, date: new Date(item.time * 1000).toLocaleDateString('en') };
    } catch { return null; }
  }));
  const items = stories.filter(Boolean);
  if (!items.length) throw new Error('No stories could be loaded.');
  return { items, fetchedAt: new Date().toISOString() };
}
