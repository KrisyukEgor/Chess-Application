import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { PrismaClient } from '@prisma/client';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const API = `${BASE_URL}/api/v1`;
const suffix = randomUUID().slice(0, 8);
const users = [
  {
    email: `e2e-first-${suffix}@example.com`,
    username: `e2e_first_${suffix}`,
    password: 'Passw0rd123',
  },
  {
    email: `e2e-second-${suffix}@example.com`,
    username: `e2e_second_${suffix}`,
    password: 'Passw0rd123',
  },
];
const createdIds = [];

let prisma;

async function api(pathname, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${API}${pathname}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000),
  });
  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }
  return { status: response.status, body: payload };
}

function ok(result, label) {
  assert.ok(
    [200, 201].includes(result.status),
    `${label}: ожидался 200/201, получен ${result.status} (${JSON.stringify(result.body)})`,
  );
  return result.body;
}

async function waitForVerificationToken(user) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const mails = await prisma.emailOutbox.findMany({
      where: { to: user.email, kind: 'verify' },
      orderBy: { createdAt: 'desc' },
    });
    const match = mails[0]?.body.match(/confirm-email\?token=([^\s]+)/);
    if (match) return match[1];
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error(`письмо подтверждения для ${user.email} не попало в EmailOutbox`);
}

async function registerAndLogin(user) {
  ok(await api('/auth/register', {
    method: 'POST',
    body: {
      email: user.email,
      username: user.username,
      password: user.password,
      consent: true,
    },
  }), 'register');

  const token = await waitForVerificationToken(user);
  ok(await api('/auth/verify-email', { method: 'POST', body: { token } }), 'verify-email');

  const login = ok(await api('/auth/login', {
    method: 'POST',
    body: { login: user.email, password: user.password },
  }), 'login');
  assert.equal(typeof login.accessToken, 'string', 'login: нет accessToken');
  assert.equal(typeof login.user?.id, 'string', 'login: нет user.id');
  createdIds.push(login.user.id);
  user.id = login.user.id;
  user.token = login.accessToken;
  console.log(`OK: register → verify → login (${user.username})`);
}

async function main() {
  try {
    const health = await fetch(`${API}/health`, { signal: AbortSignal.timeout(3000) });
    assert.ok(health.ok, `health вернул ${health.status}`);
  } catch (error) {
    throw new Error(`сервер недоступен на ${BASE_URL} (${error.message}). Запустите pnpm dev и повторите`);
  }

  prisma = new PrismaClient();
  const [first, second] = users;
  await registerAndLogin(first);
  await registerAndLogin(second);

  const search = ok(await api(`/friends/search?q=${encodeURIComponent(second.username)}`, {
    token: first.token,
  }), 'friends/search');
  assert.ok(Array.isArray(search.items), 'friends/search: нет массива items');

  const request = ok(await api('/friends/requests', {
    method: 'POST',
    token: first.token,
    body: { userId: second.id },
  }), 'friends/requests');
  assert.equal(typeof request.id, 'string', 'friends/requests: нет id заявки');
  ok(await api(`/friends/requests/${request.id}/accept`, {
    method: 'POST',
    token: second.token,
  }), 'friends/requests/:id/accept');

  const friends = ok(await api('/friends', { token: first.token }), 'friends');
  assert.ok(
    friends.items?.some((friend) => friend.id === second.id),
    'friends: принятая заявка не стала другом',
  );
  console.log('OK: друзья — поиск, заявка, принятие, список');

  const invitation = ok(await api('/friends/invitations', {
    method: 'POST',
    token: first.token,
    body: {
      userId: second.id,
      color: 'w',
      timeControl: { minutes: 5, incrementSeconds: 0 },
    },
  }), 'friends/invitations');
  assert.equal(typeof invitation.id, 'string', 'friends/invitations: нет id');

  const incoming = ok(await api('/friends/invitations?direction=incoming', {
    token: second.token,
  }), 'friends/invitations (incoming)');
  assert.ok(
    incoming.some((item) => item.id === invitation.id),
    'friends/invitations: приглашение не видно приглашённому',
  );

  const accepted = ok(await api(`/friends/invitations/${invitation.id}/accept`, {
    method: 'POST',
    token: second.token,
  }), 'friends/invitations/:id/accept');
  assert.equal(typeof accepted.roomId, 'string', 'accept invitation: нет roomId');
  assert.equal(typeof accepted.roomCode, 'string', 'accept invitation: нет roomCode');
  console.log('OK: приглашение отправлено, принято, комната создана');

  const room = ok(await api(`/rooms/${accepted.roomId}`, { token: first.token }), 'rooms/:id');
  assert.equal(room.code, accepted.roomCode, 'rooms/:id: код комнаты не совпал');
  assert.equal(typeof room.gameId, 'string', 'rooms/:id: игра не создана после входа обоих игроков');
  ok(await api(`/rooms/code/${accepted.roomCode}`, { token: second.token }), 'rooms/code/:code');
  console.log(`OK: комната ${room.code}, партия ${room.gameId}`);

  const history = ok(await api('/games?page=1', { token: first.token }), 'games');
  assert.ok(Array.isArray(history.items), 'games: нет массива items');
  assert.equal(typeof history.total, 'number', 'games: нет total');
  assert.equal(typeof history.pages, 'number', 'games: нет pages');
  console.log(
    'OK: история доступна (запись о партии появится после её завершения)',
  );

  const notifications = ok(await api('/notifications', { token: second.token }), 'notifications');
  assert.ok(Array.isArray(notifications.items), 'notifications: нет массива items');
  const unread = ok(await api('/notifications/unread-count', { token: second.token }),
    'notifications/unread-count');
  assert.equal(typeof unread.count, 'number', 'notifications/unread-count: нет count');
  const settings = ok(await api('/notifications/settings', { token: second.token }),
    'notifications/settings');
  assert.equal(typeof settings, 'object', 'notifications/settings: нет объекта настроек');
  console.log('OK: уведомления — список, счётчик, настройки');

  console.log('OK: полный сценарий register → friends → invitation → room/game → history → notifications пройден');
}

async function cleanup() {
  if (!prisma) return;
  const usersFromDb = await prisma.user.findMany({
    where: { email: { in: users.map((user) => user.email) } },
  });
  const ids = [...new Set([...createdIds, ...usersFromDb.map((user) => user.id)])];
  if (ids.length === 0) return;
  const inIds = { in: ids };
  await prisma.session.deleteMany({ where: { userId: inIds } });
  await prisma.emailToken.deleteMany({ where: { userId: inIds } });
  await prisma.notification.deleteMany({ where: { userId: inIds } });
  await prisma.notificationSetting.deleteMany({ where: { userId: inIds } });
  await prisma.friendship.deleteMany({
    where: { OR: [{ userId: inIds }, { friendId: inIds }] },
  });
  await prisma.friendRequest.deleteMany({
    where: { OR: [{ requesterId: inIds }, { addresseeId: inIds }] },
  });
  await prisma.friendInvitation.deleteMany({
    where: { OR: [{ inviterId: inIds }, { inviteeId: inIds }] },
  });
  await prisma.block.deleteMany({ where: { OR: [{ userId: inIds }, { blockedId: inIds }] } });
  await prisma.room.deleteMany({ where: { creatorId: inIds } });
  await prisma.game.deleteMany({
    where: { OR: [{ whitePlayerId: inIds }, { blackPlayerId: inIds }] },
  });
  await prisma.user.deleteMany({ where: { id: inIds } });
  await prisma.emailOutbox.deleteMany({
    where: { to: { in: users.map((user) => user.email) } },
  });
}

try {
  await main();
} catch (error) {
  console.error(`FAIL: ${error.message}`);
  process.exitCode = 1;
} finally {
  try {
    await cleanup();
  } catch (error) {
    console.warn(`ВНИМАНИЕ: тестовые данные не удалены (${error.message}). Email: ${users.map((u) => u.email).join(', ')}`);
  }
  if (prisma) await prisma.$disconnect();
}
