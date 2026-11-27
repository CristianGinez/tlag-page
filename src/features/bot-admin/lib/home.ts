import type { BotActivity, ChannelConfig, TrackedStreamer } from '../types';

/** Streamers con aviso activo y total de la lista. */
export function streamerCounts(streamers: Pick<TrackedStreamer, 'enabled'>[]): { active: number; total: number } {
  return { active: streamers.filter((s) => s.enabled).length, total: streamers.length };
}

/** Canales donde el bot puede hablar (cualquier modo salvo `off`). */
export function talkingChannels(channels: Pick<ChannelConfig, 'mode'>[]): number {
  return channels.filter((c) => c.mode !== 'off').length;
}

/** Mensajes que el bot leyó y decidió no contestar en las últimas 24 h. */
export function ignoredCount(stats: BotActivity['stats']): number {
  return (stats.skipped_filter || 0) + (stats.skipped_classifier || 0) + (stats.skipped_human_replied || 0);
}
