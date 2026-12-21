import type { RealtimeChannel } from '@supabase/supabase-js';
import type { BattleMode, CharacterCard } from '../types/jjk';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type RoomStatus = 'waiting' | 'playing' | 'finished';

export interface RealtimeRoomSnapshot {
  id: string;
  name: string;
  mode: BattleMode;
  ownerUsername: string;
  players: string[];
  status: RoomStatus;
  matchState: Record<string, unknown>;
}

export type PvpBroadcastEvent =
  | {
      type: 'match_start';
      sender: string;
      mode: BattleMode;
      hostTeam: CharacterCard[];
      guestTeam: CharacterCard[];
      timestamp: number;
    }
  | {
      type: 'turn_action';
      sender: string;
      turn: number;
      action: Record<string, unknown>;
      timestamp: number;
    }
  | {
      type: 'match_sync';
      sender: string;
      state: Record<string, unknown>;
      timestamp: number;
    };

export interface RoomRealtimeSubscription {
  sendPvpEvent: (event: PvpBroadcastEvent) => Promise<void>;
  unsubscribe: () => Promise<void>;
}

export function subscribeToRoomRealtime(options: {
  roomId: string;
  currentUsername: string;
  onRoomUpdated: (snapshot: RealtimeRoomSnapshot) => void;
  onPvpEvent?: (event: PvpBroadcastEvent) => void;
}): RoomRealtimeSubscription {
  if (!isSupabaseConfigured || !supabase) {
    return {
      sendPvpEvent: async () => {},
      unsubscribe: async () => {},
    };
  }

  const client = supabase;
  const channel: RealtimeChannel = client.channel(`jjk-room:${options.roomId}`, {
    config: {
      broadcast: { self: false },
    },
  });

  channel
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'game_rooms',
        filter: `id=eq.${options.roomId}`,
      },
      (payload) => {
        const row = payload.new as Record<string, unknown>;
        if (!row || !row.id) return;

        options.onRoomUpdated({
          id: String(row.id),
          name: String(row.name ?? ''),
          mode: (row.mode as BattleMode) ?? '5v5',
          ownerUsername: String(row.owner_username ?? ''),
          players: Array.isArray(row.players) ? (row.players as string[]) : [],
          status: (row.status as RoomStatus) ?? 'waiting',
          matchState:
            row.match_state && typeof row.match_state === 'object'
              ? (row.match_state as Record<string, unknown>)
              : {},
        });
      }
    )
    .on('broadcast', { event: 'pvp_event' }, ({ payload }) => {
      const event = payload as PvpBroadcastEvent | undefined;
      if (!event || event.sender === options.currentUsername) return;
      options.onPvpEvent?.(event);
    })
    .subscribe();

  return {
    sendPvpEvent: async (event: PvpBroadcastEvent) => {
      await channel.send({
        type: 'broadcast',
        event: 'pvp_event',
        payload: event,
      });
    },
    unsubscribe: async () => {
      await client.removeChannel(channel);
    },
  };
}

export async function updateRoomStatusAndState(
  roomId: string,
  patch: {
    mode?: BattleMode;
    status?: RoomStatus;
    matchState?: Record<string, unknown>;
  }
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;

  const updatePayload: Record<string, unknown> = {};
  if (patch.mode) updatePayload.mode = patch.mode;
  if (patch.status) updatePayload.status = patch.status;
  if (patch.matchState) updatePayload.match_state = patch.matchState;

  const { error } = await supabase
    .from('game_rooms')
    .update(updatePayload)
    .eq('id', roomId);

  return !error;
}
