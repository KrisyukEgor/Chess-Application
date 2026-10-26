export const WS_EVENTS = {
  GAME: {
    JOIN: 'game:join',
    MOVE: 'game:move',
    RESIGN: 'game:resign',
    STATE: 'game:state',
    ERROR: 'game:error',
  },
} as const;
