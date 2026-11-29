export const WS_EVENTS = {
  GAME: {
    JOIN: 'game:join',
    MOVE: 'game:move',
    RESIGN: 'game:resign',
    ABORT: 'game:abort',
    DRAW_OFFER: 'game:draw-offer',
    DRAW_ACCEPT: 'game:draw-accept',
    DRAW_DECLINE: 'game:draw-decline',
    TAKEBACK_REQUEST: 'game:takeback-request',
    TAKEBACK_ACCEPT: 'game:takeback-accept',
    TAKEBACK_DECLINE: 'game:takeback-decline',
    PING: 'game:ping',
    PONG: 'game:pong',
    STATE: 'game:state',
    ERROR: 'game:error',
  },
} as const;
