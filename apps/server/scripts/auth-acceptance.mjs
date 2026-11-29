import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { PrismaClient } from '@prisma/client';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const prisma = new PrismaClient();
const suffix = randomUUID().slice(0, 8);
const email = `acceptance-${suffix}@example.com`;
const username = `accept_${suffix}`;
const password = 'Passw0rd123';

function cookieFrom(response) {
  const header = response.headers.getSetCookie().find((value) => value.startsWith('refreshToken='));
  assert.ok(header, 'refresh cookie must be set');
  return header.split(';')[0];
}

async function json(response) {
  return response.json();
}

async function request(pathname, { method = 'GET', body, cookie, accessToken } = {}) {
  return fetch(`${BASE_URL}/api/v1${pathname}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function waitForVerificationToken(minCount = 1) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const mails = await prisma.emailOutbox.findMany({
      where: { to: email, kind: 'verify' },
      orderBy: { createdAt: 'desc' },
    });
    const match = mails.length >= minCount ? mails[0]?.body.match(/confirm-email\?token=([^\s]+)/) : null;
    if (match) {
      return match[1];
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('verification email was not sent');
}

async function main() {
  const registered = await request('/auth/register', {
    method: 'POST',
    body: { email, username, password, consent: true },
  });
  assert.equal(registered.status, 201);

  const repeated = await request('/auth/register', {
    method: 'POST',
    body: { email, username: `${username}_2`, password, consent: true },
  });
  assert.equal(repeated.status, 201, 'repeated registration answers the same');

  const loginBeforeVerify = await request('/auth/login', {
    method: 'POST',
    body: { login: email, password },
  });
  assert.equal(loginBeforeVerify.status, 403);
  assert.equal((await json(loginBeforeVerify)).code, 'EMAIL_NOT_VERIFIED');

  const token = await waitForVerificationToken(2);
  const verificationEmails = await prisma.emailOutbox.count({
    where: { to: email, kind: 'verify' },
  });
  assert.ok(verificationEmails >= 2, 'repeated registration queues a new verification email');

  const verified = await request('/auth/verify-email', {
    method: 'POST',
    body: { token },
  });
  assert.equal(verified.status, 200);

  await prisma.user.update({ where: { email }, data: { blockedReason: 'проверка' } });
  const blocked = await request('/auth/login', {
    method: 'POST',
    body: { login: email, password },
  });
  assert.equal(blocked.status, 403);
  assert.equal((await json(blocked)).code, 'ACCOUNT_BLOCKED');
  await prisma.user.update({ where: { email }, data: { blockedReason: null } });

  const login = await request('/auth/login', {
    method: 'POST',
    body: { login: username, password },
  });
  assert.equal(login.status, 200);
  const firstCookie = cookieFrom(login);

  const rotated = await request('/auth/refresh', { method: 'POST', cookie: firstCookie });
  assert.equal(rotated.status, 200);
  const secondCookie = cookieFrom(rotated);
  assert.notEqual(firstCookie, secondCookie);

  const duplicateTab = await request('/auth/refresh', {
    method: 'POST',
    cookie: firstCookie,
  });
  assert.equal(duplicateTab.status, 200, 'same refresh inside 10s returns only a new access token');

  await new Promise((resolve) => setTimeout(resolve, 11_000));

  const reused = await request('/auth/refresh', { method: 'POST', cookie: firstCookie });
  assert.equal(reused.status, 401);
  assert.equal((await json(reused)).code, 'REFRESH_TOKEN_REUSED');

  const revokedFamily = await request('/auth/refresh', {
    method: 'POST',
    cookie: secondCookie,
  });
  assert.equal(revokedFamily.status, 401, 'reuse revokes the whole token family');

  const secondLogin = await request('/auth/login', {
    method: 'POST',
    body: { login: email, password },
  });
  assert.equal(secondLogin.status, 200);
  const secondLoginBody = await json(secondLogin);
  const logoutCookie = cookieFrom(secondLogin);

  const logout = await request('/auth/logout', {
    method: 'POST',
    cookie: logoutCookie,
    accessToken: secondLoginBody.accessToken,
  });
  assert.equal(logout.status, 200);

  const accessAfterLogout = await request('/auth/sessions', {
    accessToken: secondLoginBody.accessToken,
  });
  assert.equal(accessAfterLogout.status, 401);

  console.log('OK: регистрация, подтверждение, refresh, повтор refresh и отзыв сессии');
}

try {
  await main();
} finally {
  const user = await prisma.user.findUnique({ where: { email } });
  if (user) {
    await prisma.session.deleteMany({ where: { userId: user.id } });
    await prisma.emailToken.deleteMany({ where: { userId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  }
  await prisma.emailOutbox.deleteMany({ where: { to: email } });
  await prisma.$disconnect();
}
