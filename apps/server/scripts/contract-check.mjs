import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Статическая проверка контрактов @chess/shared: TS-типы нельзя импортировать из .mjs,
// поэтому читаем исходники пакета и сверяем состав полей с ожидаемыми DTO.
const TYPES_DIR = new URL('../../../packages/shared/src/types/', import.meta.url);
const EVENTS_FILE = new URL('../../../packages/shared/src/events.ts', import.meta.url);

const EXPECTED_DTOS = [
  {
    file: 'auth',
    dto: 'AuthUserDto',
    fields: ['id', 'email', 'username', 'role', 'emailVerified'],
  },
  {
    file: 'auth',
    dto: 'RegisterRequestDto',
    fields: ['email', 'username', 'password', 'consent'],
  },
  { file: 'auth', dto: 'LoginRequestDto', fields: ['login', 'password'] },
  { file: 'auth', dto: 'AuthResponseDto', fields: ['accessToken', 'user'] },
  { file: 'auth', dto: 'ApiErrorDto', fields: ['code', 'message', 'requestId'] },
  { file: 'chess', dto: 'ChessMoveDto', fields: ['from', 'to'] },
  { file: 'chess', dto: 'MoveDto', fields: ['halfmove', 'from', 'to', 'san', 'uci', 'fenAfter'] },
  {
    file: 'chess',
    dto: 'GameStateDto',
    fields: ['id', 'fen', 'turn', 'status', 'isCheck', 'isCheckmate', 'isDraw', 'winner', 'moves', 'serverTime'],
  },
  { file: 'chess', dto: 'GameErrorDto', fields: ['code', 'message'] },
  {
    file: 'chess',
    dto: 'RoomDto',
    fields: ['id', 'code', 'creatorId', 'creatorColor', 'observers', 'allowObservers', 'status', 'createdAt', 'expiresAt'],
  },
  { file: 'friends', dto: 'FriendSummaryDto', fields: ['id', 'username', 'online'] },
  {
    file: 'friends',
    dto: 'FriendRequestDto',
    fields: ['id', 'requesterId', 'addresseeId', 'status', 'createdAt'],
  },
  {
    file: 'friends',
    dto: 'FriendInvitationDto',
    fields: ['id', 'inviterId', 'inviteeId', 'color', 'status', 'createdAt', 'expiresAt'],
  },
  {
    file: 'history',
    dto: 'GameHistoryItemDto',
    fields: ['id', 'whitePlayerId', 'winner', 'result', 'myColor', 'isImported', 'plies'],
  },
  { file: 'history', dto: 'GameHistoryPageDto', fields: ['items', 'total', 'page', 'pages', 'limit'] },
  {
    file: 'notifications',
    dto: 'NotificationDto',
    fields: ['id', 'type', 'title', 'body', 'read', 'createdAt'],
  },
  { file: 'notifications', dto: 'NotificationPageDto', fields: ['items', 'total'] },
  { file: 'admin', dto: 'AdminUserDto', fields: ['id', 'username', 'role', 'active'] },
  {
    file: 'admin',
    dto: 'AdminSettingsDto',
    fields: ['maxObservers', 'roomTtlMinutes', 'notificationRetentionDays', 'mailDailyLimit'],
  },
];

const EXPECTED_EVENTS = [
  'game:join',
  'game:move',
  'game:resign',
  'game:abort',
  'game:draw-offer',
  'game:draw-accept',
  'game:draw-decline',
  'game:takeback-request',
  'game:takeback-accept',
  'game:takeback-decline',
  'game:ping',
  'game:pong',
  'game:state',
  'game:error',
];

function readTypeSource(file) {
  return readFileSync(new URL(`${file}.ts`, TYPES_DIR), 'utf8');
}

function interfaceBody(source, dto) {
  const start = source.indexOf(`export interface ${dto} `);
  assert.notEqual(start, -1, `${dto}: интерфейс не найден`);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1;
    if (source[index] === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(open + 1, index);
    }
  }
  throw new Error(`${dto}: незакрытый интерфейс`);
}

function fieldsOf(source, dto) {
  const body = interfaceBody(source, dto);
  return new Set(
    [...body.matchAll(/^[ \t]{2,}([A-Za-z_]\w*)\??[ \t]*:/gm)].map((match) => match[1]),
  );
}

let failed = 0;
for (const { file, dto, fields } of EXPECTED_DTOS) {
  const source = readTypeSource(file);
  const actual = fieldsOf(source, dto);
  const missing = fields.filter((field) => !actual.has(field));
  if (missing.length > 0) {
    failed += 1;
    console.log(`FAIL ${dto} (${file}.ts): нет полей ${missing.join(', ')}`);
  } else {
    console.log(`OK   ${dto} (${file}.ts): ${fields.length} полей`);
  }
}

const eventsSource = readFileSync(EVENTS_FILE, 'utf8');
const actualEvents = new Set(
  [...eventsSource.matchAll(/'(game:[a-z-]+)'/g)].map((match) => match[1]),
);
const missingEvents = EXPECTED_EVENTS.filter((event) => !actualEvents.has(event));
if (missingEvents.length > 0) {
  failed += 1;
  console.log(`FAIL WS_EVENTS: нет событий ${missingEvents.join(', ')}`);
} else {
  console.log(`OK   WS_EVENTS: ${EXPECTED_EVENTS.length} событий`);
}

if (failed > 0) {
  process.exitCode = 1;
  console.error(`Контракты не совпадают: ${failed} ошибок`);
} else {
  console.log('OK: контракты @chess/shared совпадают с ожидаемыми');
}
