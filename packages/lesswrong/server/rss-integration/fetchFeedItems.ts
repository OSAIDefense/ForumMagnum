import type FeedParser from 'feedparser';
import { Readable } from 'stream';

export async function fetchFeedItems(url: string): Promise<FeedParser.Item[]> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Fetching RSS feed ${url} failed with HTTP ${response.status}`);
  }
  const { default: FeedParser } = await import('feedparser');
  const feedBytes = Buffer.from(await response.arrayBuffer());
  const parser = Readable.from([feedBytes]).pipe(new FeedParser());
  const items: FeedParser.Item[] = [];
  for await (const item of parser) {
    items.push(item);
  }
  return items;
}
