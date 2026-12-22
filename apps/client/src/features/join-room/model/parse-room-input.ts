const ROOM_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

export type JoinTarget = { kind: 'code'; code: string } | { kind: 'room'; id: string };

export function normalizeRoomCode(value: string): string {
  return value.trim().toUpperCase();
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function parseJoinInput(raw: string, base = 'http://localhost'): JoinTarget | null {
  const value = raw.trim();
  if (!value) return null;

  const looksLikeLink = /^https?:\/\//i.test(value) || value.startsWith('/');
  if (looksLikeLink) {
    let url: URL;
    try {
      url = new URL(value, base);
    } catch {
      return null;
    }

    const segments = url.pathname.split('/').filter(Boolean).map(decodeSegment);
    if (segments.length !== 2) return null;

    const [section, rawId] = segments;
    if (section === 'rooms') {
      const code = normalizeRoomCode(rawId);
      return ROOM_CODE_PATTERN.test(code) ? { kind: 'code', code } : null;
    }

    if (section === 'room') {
      const maybeCode = normalizeRoomCode(rawId);
      if (ROOM_CODE_PATTERN.test(maybeCode)) {
        return { kind: 'code', code: maybeCode };
      }
      return { kind: 'room', id: rawId };
    }

    return null;
  }

  const code = normalizeRoomCode(value);
  return ROOM_CODE_PATTERN.test(code) ? { kind: 'code', code } : null;
}
