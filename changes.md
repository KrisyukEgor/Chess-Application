## 2026-12-23 — Друзья: исправлено принятие заявки (404 после принятия)

Причина: в БД уникальный индекс `idx_friendships_pair` хранит дружбу как неупорядоченную пару, а `PrismaFriendRepository` искал и создавал только направленные строки. При принятии заявки `FriendService` вызывал `addFriendship` дважды: первая вставка проходила, вторая падала по уникальному индексу уже после удаления заявки, поэтому повторный клик получал 404 «Friend request not found». Теперь дружба хранится канонически (`min/max` id), чтение и удаление работают в обе стороны, а старые строки в обратном направлении распознаются. В `acceptRequest` дружба создаётся до удаления заявки, чтобы не оставлять частичное состояние. Кнопки действий отключаются на время мутации, ошибка действия показывается в интерфейсе.

Проверки: серверные тесты 193/193, клиентские 24/24, typecheck/build/lint клиента и сервера, ручной сценарий через API (заявка → accept 201 → дружба видна обоим, 0 заявок).

### `apps/server/src/friends/infrastructure/prisma-friend.repository.ts` — изменён

```diff
@@ -97,30 +97,48 @@ export class PrismaFriendRepository implements IFriendRepository {
   }

   public async areFriends(userId: string, friendId: string): Promise<boolean> {
-    const friendship = await this.prisma.friendship.findUnique({
-      where: { userId_friendId: { userId, friendId } },
+    const friendship = await this.prisma.friendship.findFirst({
+      where: {
+        OR: [
+          { userId, friendId },
+          { userId: friendId, friendId: userId },
+        ],
+      },
+      select: { id: true },
     });
     return Boolean(friendship);
   }

   public async listFriendIds(userId: string): Promise<string[]> {
     const rows = await this.prisma.friendship.findMany({
-      where: { userId },
-      select: { friendId: true },
+      where: { OR: [{ userId }, { friendId: userId }] },
+      select: { userId: true, friendId: true },
     });
-    return rows.map((row) => row.friendId);
+    return rows.map((row) => (row.userId === userId ? row.friendId : row.userId));
   }

   public async addFriendship(userId: string, friendId: string): Promise<void> {
-    await this.prisma.friendship.upsert({
-      where: { userId_friendId: { userId, friendId } },
-      create: { userId, friendId },
-      update: {},
+    const [firstId, secondId] = this.canonicalPair(userId, friendId);
+    await this.prisma.friendship.createMany({
+      data: [{ userId: firstId, friendId: secondId }],
+      skipDuplicates: true,
     });
   }

   public async removeFriendship(userId: string, friendId: string): Promise<void> {
-    await this.prisma.friendship.deleteMany({ where: { userId, friendId } });
+    const [firstId, secondId] = this.canonicalPair(userId, friendId);
+    await this.prisma.friendship.deleteMany({
+      where: {
+        OR: [
+          { userId: firstId, friendId: secondId },
+          { userId: secondId, friendId: firstId },
+        ],
+      },
+    });
+  }
+
+  private canonicalPair(userId: string, friendId: string): [string, string] {
+    return userId < friendId ? [userId, friendId] : [friendId, userId];
   }

   public async removeRequestsBetween(userId: string, otherId: string): Promise<void> {
```

### `apps/server/src/friends/infrastructure/raw-friend.repository.ts` — изменён

```diff
@@ -1,3 +1,5 @@
+import { randomUUID } from 'node:crypto';
+
 import type {
   Color,
   FriendInvitationStatus,
@@ -106,7 +108,8 @@ export class RawFriendRepository implements IFriendRepository {
   public async areFriends(userId: string, friendId: string): Promise<boolean> {
     const rows = await this.prisma.$queryRaw<{ id: string }[]>`
       SELECT id FROM friendships
-      WHERE user_id = ${userId} AND friend_id = ${friendId}
+      WHERE (user_id = ${userId} AND friend_id = ${friendId})
+         OR (user_id = ${friendId} AND friend_id = ${userId})
       LIMIT 1
     `;
     return rows.length > 0;
@@ -114,22 +117,27 @@ export class RawFriendRepository implements IFriendRepository {

   public async listFriendIds(userId: string): Promise<string[]> {
     const rows = await this.prisma.$queryRaw<{ friendId: string }[]>`
-      SELECT friend_id AS "friendId" FROM friendships WHERE user_id = ${userId}
+      SELECT CASE WHEN user_id = ${userId} THEN friend_id ELSE user_id END AS "friendId"
+      FROM friendships
+      WHERE user_id = ${userId} OR friend_id = ${userId}
     `;
     return rows.map((row) => row.friendId);
   }

   public async addFriendship(userId: string, friendId: string): Promise<void> {
+    const [firstId, secondId] = userId < friendId ? [userId, friendId] : [friendId, userId];
     await this.prisma.$executeRaw`
-      INSERT INTO friendships (user_id, friend_id)
-      VALUES (${userId}, ${friendId})
-      ON CONFLICT (user_id, friend_id) DO NOTHING
+      INSERT INTO friendships (id, user_id, friend_id)
+      VALUES (${randomUUID()}, ${firstId}, ${secondId})
+      ON CONFLICT DO NOTHING
     `;
   }

   public async removeFriendship(userId: string, friendId: string): Promise<void> {
     await this.prisma.$executeRaw`
-      DELETE FROM friendships WHERE user_id = ${userId} AND friend_id = ${friendId}
+      DELETE FROM friendships
+      WHERE (user_id = ${userId} AND friend_id = ${friendId})
+         OR (user_id = ${friendId} AND friend_id = ${userId})
     `;
   }
```

### `apps/server/src/friends/application/friend.service.ts` — изменён

```diff
@@ -133,10 +133,10 @@ export class FriendService {
   public async acceptRequest(userId: string, requestId: string): Promise<FriendRequestDto> {
     const request = await this.findRequest(requestId);
     this.runDomain(() => request.accept(userId));
-    await this.repository.saveRequest(request);
-    await this.repository.removeRequestsBetween(userId, request.requesterId);
     await this.repository.addFriendship(userId, request.requesterId);
     await this.repository.addFriendship(request.requesterId, userId);
+    await this.repository.saveRequest(request);
+    await this.repository.removeRequestsBetween(userId, request.requesterId);
     const names = await this.users.displayNames([request.requesterId, userId]);
     await this.eventBus.publish(
       new FriendRequestAcceptedEvent(
```

### `apps/server/src/friends/infrastructure/prisma-friend.repository.spec.ts` — новый файл

```diff
@@ -0,0 +1,101 @@
+import type { PrismaService } from '@/shared/infrastructure';
+
+import { PrismaFriendRepository } from './prisma-friend.repository';
+
+type Row = { id: string; userId: string; friendId: string };
+type Pair = Partial<{ userId: string; friendId: string }>;
+type Where = { OR: Pair[] };
+
+class FakeFriendshipStore {
+  public rows: Row[] = [];
+  private seq = 0;
+
+  private matches(row: Row, where: Where): boolean {
+    return where.OR.some(
+      (pair) =>
+        (pair.userId === undefined || row.userId === pair.userId) &&
+        (pair.friendId === undefined || row.friendId === pair.friendId),
+    );
+  }
+
+  public async findFirst({ where }: { where: Where }): Promise<Row | null> {
+    return this.rows.find((row) => this.matches(row, where)) ?? null;
+  }
+
+  public async findMany({ where }: { where: Where }): Promise<Row[]> {
+    return this.rows.filter((row) => this.matches(row, where));
+  }
+
+  public async createMany({
+    data,
+    skipDuplicates,
+  }: {
+    data: Array<{ userId: string; friendId: string }>;
+    skipDuplicates?: boolean;
+  }): Promise<{ count: number }> {
+    let count = 0;
+    for (const entry of data) {
+      const duplicate = this.rows.some(
+        (row) =>
+          (row.userId === entry.userId && row.friendId === entry.friendId) ||
+          (row.userId === entry.friendId && row.friendId === entry.userId),
+      );
+      if (duplicate) {
+        if (skipDuplicates) continue;
+        throw new Error('unique pair violation');
+      }
+      this.rows.push({ id: `f${++this.seq}`, ...entry });
+      count += 1;
+    }
+    return { count };
+  }
+
+  public async deleteMany({ where }: { where: Where }): Promise<{ count: number }> {
+    const before = this.rows.length;
+    this.rows = this.rows.filter((row) => !this.matches(row, where));
+    return { count: before - this.rows.length };
+  }
+}
+
+const createRepository = (store: FakeFriendshipStore): PrismaFriendRepository =>
+  new PrismaFriendRepository({ friendship: store } as unknown as PrismaService);
+
+describe('PrismaFriendRepository', () => {
+  it('хранит одну дружбу на неупорядоченную пару и читает её в обе стороны', async () => {
+    const store = new FakeFriendshipStore();
+    const repository = createRepository(store);
+
+    await repository.addFriendship('u1', 'u2');
+    await repository.addFriendship('u2', 'u1');
+
+    expect(store.rows).toHaveLength(1);
+    expect(await repository.areFriends('u1', 'u2')).toBe(true);
+    expect(await repository.areFriends('u2', 'u1')).toBe(true);
+    expect(await repository.listFriendIds('u1')).toEqual(['u2']);
+    expect(await repository.listFriendIds('u2')).toEqual(['u1']);
+  });
+
+  it('удаляет дружбу независимо от направления', async () => {
+    const store = new FakeFriendshipStore();
+    const repository = createRepository(store);
+    await repository.addFriendship('u1', 'u2');
+
+    await repository.removeFriendship('u2', 'u1');
+
+    expect(store.rows).toHaveLength(0);
+    expect(await repository.areFriends('u1', 'u2')).toBe(false);
+  });
+
+  it('распознаёт дружбу, сохранённую в старом обратном направлении', async () => {
+    const store = new FakeFriendshipStore();
+    store.rows.push({ id: 'legacy', userId: 'u2', friendId: 'u1' });
+    const repository = createRepository(store);
+
+    await repository.addFriendship('u1', 'u2');
+
+    expect(store.rows).toHaveLength(1);
+    expect(await repository.areFriends('u1', 'u2')).toBe(true);
+    expect(await repository.listFriendIds('u1')).toEqual(['u2']);
+    expect(await repository.listFriendIds('u2')).toEqual(['u1']);
+  });
+});
```

### `apps/client/src/features/friends/ui/FriendRequestsList.tsx` — изменён

```diff
@@ -23,10 +23,17 @@ function IncomingList({ entries }: { entries: DoorEntry[] }) {
   const navigate = useNavigate();
   const requestActions = useFriendActions();
   const inviteActions = useInvitationActions();
+  const busy = requestActions.answer.isPending || inviteActions.answer.isPending;
+  const error = requestActions.answer.error ?? inviteActions.answer.error;

   return (
     <section className={styles.clubSection} id="club-door" aria-label={ru.friends.atDoor}>
       <h2 className="panel__title">{ru.friends.atDoor}</h2>
+      {error && (
+        <p className="alert alert--error" role="alert">
+          {ru.common.unknownError}
+        </p>
+      )}
       {entries.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
       <div className={styles.clubNotes}>
         {entries.map((entry) =>
@@ -43,6 +50,7 @@ function IncomingList({ entries }: { entries: DoorEntry[] }) {
                 <button
                   className="button button--small"
                   type="button"
+                  disabled={busy}
                   onClick={() =>
                     requestActions.answer.mutate({ id: entry.request.id, action: 'accept' })
                   }
@@ -52,6 +60,7 @@ function IncomingList({ entries }: { entries: DoorEntry[] }) {
                 <button
                   className="button button--ghost button--small"
                   type="button"
+                  disabled={busy}
                   onClick={() =>
                     requestActions.answer.mutate({ id: entry.request.id, action: 'decline' })
                   }
@@ -79,6 +88,7 @@ function IncomingList({ entries }: { entries: DoorEntry[] }) {
                 <button
                   className="button button--small"
                   type="button"
+                  disabled={busy}
                   onClick={() =>
                     inviteActions.answer.mutate(
                       { id: entry.invitation.id, action: 'accept' },
@@ -95,6 +105,7 @@ function IncomingList({ entries }: { entries: DoorEntry[] }) {
                 <button
                   className="button button--ghost button--small"
                   type="button"
+                  disabled={busy}
                   onClick={() =>
                     inviteActions.answer.mutate({ id: entry.invitation.id, action: 'decline' })
                   }
@@ -119,6 +130,7 @@ function OutgoingList({
 }) {
   const requestActions = useFriendActions();
   const inviteActions = useInvitationActions();
+  const busy = requestActions.answer.isPending || inviteActions.answer.isPending;

   const rows = [
     ...requests.map((request) => ({
@@ -151,7 +163,7 @@ function OutgoingList({
               <span className={styles.friendEntryKind}>{row.kind}</span>
               <span className={[styles.friendEntryWhen, 'tnum'].filter(Boolean).join(" ")}>{row.when}</span>
               <div className={styles.friendEntryActions}>
-                <button className="button button--ghost button--small" type="button" onClick={row.cancel}>
+                <button className="button button--ghost button--small" type="button" disabled={busy} onClick={row.cancel}>
                   {row.cancelLabel}
                 </button>
               </div>
```

## 2026-12-23 — Комната: «За столом» по ТЗ, пресеты, вход по коду/ссылке, приглашения и impeccable

`RoomPage` пересобрана на FSD-композицию в две колонки: форма создания комнаты с 9 пресетами контроля времени, раскрытием «Свой контроль» (1–180 мин, 0–60 сек), выбором цвета «Белые / Случайно / Чёрные» и доступным переключателем наблюдателей; форма входа принимает 8-символьный код с автопереводом в верхний регистр или полную ссылку на комнату; добавлен блок входящих приглашений на реальном API (`useInvitations` / `useInvitationActions`) с loading / empty / error и переходом в созданную комнату. Моки и фейковые данные не добавлялись; баннер своих игр и список активных комнат не реализованы, потому что на бэкенде пока нет соответствующего API. Проверки: typecheck, build, lint, 24 теста, `impeccable detect` — 0, CDP-аудит 1440×900 dark/light — без переполнения, ошибок консоли, проблем контраста и целей <44px.

### `apps/client/src/pages/room/ui/RoomPage.tsx` — изменён

```diff
@@ -1,26 +1,38 @@
 import { CreateRoomForm } from '@/features/create-room';
+import { RoomInvitations } from '@/features/friends';
 import { JoinRoomForm } from '@/features/join-room';
 import { ru } from '@/shared/i18n';

+import styles from './RoomPage.module.css';
+
 export function RoomPage() {
   return (
-    <div className="page page--wide room-hub">
-      <div className="hub-heading">
+    <div className={`page page--wide ${styles.page}`}>
+      <header className={styles.heading}>
         <h1 className="page-title">{ru.room.hubTitle}</h1>
-        <p className="hub-subtitle">{ru.room.hubSubtitle}</p>
-      </div>
+        <p className={styles.subtitle}>{ru.room.hubSubtitle}</p>
+      </header>

-      <div className="room-hub__grid">
-        <section className="room-hub__card">
-          <h2 className="panel__title">{ru.room.create}</h2>
+      <div className={styles.grid}>
+        <section className={styles.card} aria-labelledby="room-create-title">
+          <h2 id="room-create-title" className="panel__title">
+            {ru.room.create}
+          </h2>
           <CreateRoomForm />
         </section>

-        <section className="room-hub__card">
-          <h2 className="panel__title">{ru.room.joinByCode}</h2>
-          <JoinRoomForm />
-          <p className="room-hint">{ru.room.waitingHint}</p>
-        </section>
+        <div className={styles.side}>
+          <section className={styles.card} aria-labelledby="room-join-title">
+            <h2 id="room-join-title" className="panel__title">
+              {ru.room.joinByCode}
+            </h2>
+            <JoinRoomForm />
+          </section>
+
+          <section className={styles.card} aria-labelledby="room-invitations-title">
+            <RoomInvitations />
+          </section>
+        </div>
       </div>
     </div>
   );
```

### `apps/client/src/pages/room/ui/RoomPage.module.css` — новый файл

```diff
@@ -0,0 +1,43 @@
+.page {
+  width: 100%;
+  max-width: 1120px;
+  padding: 32px 16px 48px;
+  gap: 24px;
+}
+
+.heading {
+  display: grid;
+  gap: 4px;
+}
+
+.subtitle {
+  font-size: 0.95rem;
+  color: var(--muted);
+}
+
+.grid {
+  display: grid;
+  grid-template-columns: minmax(0, 1.45fr) minmax(320px, 1fr);
+  gap: 24px;
+  align-items: start;
+}
+
+.side {
+  display: grid;
+  gap: 24px;
+  min-width: 0;
+}
+
+.card {
+  min-width: 0;
+  padding: 24px;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 16px;
+}
+
+@media (max-width: 900px) {
+  .grid {
+    grid-template-columns: minmax(0, 1fr);
+  }
+}
```

### `apps/client/src/features/create-room/ui/CreateRoomForm.tsx` — изменён

```diff
@@ -1,31 +1,112 @@
 import type { CreateRoomDto } from '@chess/shared';
+import { useId, useState } from 'react';
 import { useForm } from 'react-hook-form';

 import { useCreateRoom } from '@/features/create-room/model/use-create-room';
 import { ApiError } from '@/shared/api';
 import { ru } from '@/shared/i18n';

+import styles from './CreateRoomForm.module.css';
+
+type ColorChoice = 'w' | 'b' | 'random';
+type TimePreset = { minutes: number; incrementSeconds: number };
+
 type FormValues = {
-  creatorColor: 'w' | 'b';
+  creatorColor: ColorChoice;
   minutes: number;
   incrementSeconds: number;
   allowObservers: boolean;
 };

+const PRESETS: readonly TimePreset[] = [
+  { minutes: 1, incrementSeconds: 0 },
+  { minutes: 1, incrementSeconds: 1 },
+  { minutes: 2, incrementSeconds: 1 },
+  { minutes: 3, incrementSeconds: 0 },
+  { minutes: 3, incrementSeconds: 2 },
+  { minutes: 5, incrementSeconds: 0 },
+  { minutes: 10, incrementSeconds: 0 },
+  { minutes: 15, incrementSeconds: 10 },
+  { minutes: 30, incrementSeconds: 0 },
+];
+
+const DEFAULT_PRESET: TimePreset = { minutes: 5, incrementSeconds: 0 };
+
+function presetKey(preset: TimePreset): string {
+  return `${preset.minutes}+${preset.incrementSeconds}`;
+}
+
+function ChevronIcon() {
+  return (
+    <svg className={styles.chevron} viewBox="0 0 24 24" fill="none" aria-hidden="true">
+      <path
+        d="m6 9 6 6 6-6"
+        stroke="currentColor"
+        strokeWidth="2"
+        strokeLinecap="round"
+        strokeLinejoin="round"
+      />
+    </svg>
+  );
+}
+
 export function CreateRoomForm() {
-  const { register, handleSubmit } = useForm<FormValues>({
-    defaultValues: {
-      creatorColor: 'w',
-      minutes: 5,
-      incrementSeconds: 3,
-      allowObservers: true,
-    },
-  });
+  const { register, handleSubmit, setValue, getValues, clearErrors, formState } =
+    useForm<FormValues>({
+      defaultValues: {
+        creatorColor: 'w',
+        minutes: DEFAULT_PRESET.minutes,
+        incrementSeconds: DEFAULT_PRESET.incrementSeconds,
+        allowObservers: true,
+      },
+    });
+  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
+  const [selectedPreset, setSelectedPreset] = useState(presetKey(DEFAULT_PRESET));
+  const [customSnapshot, setCustomSnapshot] = useState<TimePreset | null>(null);
+  const minutesErrorId = useId();
+  const incrementErrorId = useId();
   const mutation = useCreateRoom();

+  const selectPreset = (preset: TimePreset) => {
+    setMode('preset');
+    setSelectedPreset(presetKey(preset));
+    setValue('minutes', preset.minutes);
+    setValue('incrementSeconds', preset.incrementSeconds);
+    clearErrors(['minutes', 'incrementSeconds']);
+  };
+
+  const toggleCustom = () => {
+    if (mode === 'custom') {
+      setCustomSnapshot({
+        minutes: getValues('minutes'),
+        incrementSeconds: getValues('incrementSeconds'),
+      });
+      const preset =
+        PRESETS.find((item) => presetKey(item) === selectedPreset) ?? DEFAULT_PRESET;
+      setValue('minutes', preset.minutes);
+      setValue('incrementSeconds', preset.incrementSeconds);
+      clearErrors(['minutes', 'incrementSeconds']);
+      setMode('preset');
+      return;
+    }
+
+    setMode('custom');
+    clearErrors(['minutes', 'incrementSeconds']);
+    if (customSnapshot) {
+      setValue('minutes', customSnapshot.minutes);
+      setValue('incrementSeconds', customSnapshot.incrementSeconds);
+    }
+  };
+
   const submit = handleSubmit((values: FormValues) => {
+    const creatorColor: 'w' | 'b' =
+      values.creatorColor === 'random'
+        ? Math.random() < 0.5
+          ? 'w'
+          : 'b'
+        : values.creatorColor;
     const dto: CreateRoomDto = {
-      creatorColor: values.creatorColor,
+      creatorColor,
       allowObservers: values.allowObservers,
       timeControl: {
         minutes: Number(values.minutes),
@@ -36,50 +117,142 @@ export function CreateRoomForm() {
   });

   return (
-    <form className="form" onSubmit={submit}>
-      <label className="field">
-        <span className="field__label">{ru.room.color}</span>
-        <select className="field__input" {...register('creatorColor')}>
-          <option value="w">{ru.room.white}</option>
-          <option value="b">{ru.room.black}</option>
-        </select>
-      </label>
-      <div className="field-row">
-        <label className="field">
-          <span className="field__label">{ru.room.minutes}</span>
-          <input
-            className="field__input"
-            type="number"
-            min={1}
-            max={180}
-            {...register('minutes', { valueAsNumber: true })}
-          />
-        </label>
-        <label className="field">
-          <span className="field__label">{ru.room.increment}</span>
-          <input
-            className="field__input"
-            type="number"
-            min={0}
-            max={60}
-            {...register('incrementSeconds', { valueAsNumber: true })}
-          />
-        </label>
-      </div>
-      <label className="checkbox">
-        <input type="checkbox" {...register('allowObservers')} />
-        {ru.room.observers}
+    <form className={styles.form} onSubmit={submit} noValidate>
+      <fieldset className={styles.group}>
+        <legend className={styles.groupTitle}>{ru.room.time}</legend>
+        <div className={styles.presets}>
+          {PRESETS.map((preset) => {
+            const key = presetKey(preset);
+            return (
+              <button
+                key={key}
+                type="button"
+                className={styles.preset}
+                aria-pressed={mode === 'preset' && selectedPreset === key}
+                aria-label={ru.room.presetLabel(preset.minutes, preset.incrementSeconds)}
+                onClick={() => selectPreset(preset)}
+              >
+                <span className="tnum">
+                  {preset.minutes} + {preset.incrementSeconds}
+                </span>
+              </button>
+            );
+          })}
+        </div>
+
+        <div className={styles.customHeader}>
+          <button
+            type="button"
+            className={styles.customToggle}
+            aria-expanded={mode === 'custom'}
+            aria-controls="create-room-custom"
+            onClick={toggleCustom}
+          >
+            <span>{ru.room.customControl}</span>
+            <ChevronIcon />
+          </button>
+          <span className={styles.customRange}>{ru.room.customRange}</span>
+        </div>
+
+        <div className={styles.customFields} id="create-room-custom" hidden={mode !== 'custom'}>
+            <label className={styles.field}>
+              <span className={styles.label}>{ru.room.minutes}</span>
+              <input
+                className={`${styles.input}${formState.errors.minutes ? ` ${styles.inputInvalid}` : ''}`}
+                type="number"
+                inputMode="numeric"
+                min={1}
+                max={180}
+                step={1}
+                aria-invalid={formState.errors.minutes ? true : undefined}
+                aria-describedby={formState.errors.minutes ? minutesErrorId : undefined}
+                {...register('minutes', {
+                  valueAsNumber: true,
+                  validate: (value) =>
+                    (Number.isInteger(value) && value >= 1 && value <= 180) ||
+                    ru.room.minutesError,
+                })}
+              />
+              {formState.errors.minutes && (
+                <span id={minutesErrorId} className={styles.fieldError} role="alert">
+                  {formState.errors.minutes.message}
+                </span>
+              )}
+            </label>
+            <label className={styles.field}>
+              <span className={styles.label}>{ru.room.increment}</span>
+              <input
+                className={`${styles.input}${formState.errors.incrementSeconds ? ` ${styles.inputInvalid}` : ''}`}
+                type="number"
+                inputMode="numeric"
+                min={0}
+                max={60}
+                step={1}
+                aria-invalid={formState.errors.incrementSeconds ? true : undefined}
+                aria-describedby={
+                  formState.errors.incrementSeconds ? incrementErrorId : undefined
+                }
+                {...register('incrementSeconds', {
+                  valueAsNumber: true,
+                  validate: (value) =>
+                    (Number.isInteger(value) && value >= 0 && value <= 60) ||
+                    ru.room.incrementError,
+                })}
+              />
+              {formState.errors.incrementSeconds && (
+                <span id={incrementErrorId} className={styles.fieldError} role="alert">
+                  {formState.errors.incrementSeconds.message}
+                </span>
+              )}
+            </label>
+          </div>
+      </fieldset>
+
+      <fieldset className={styles.group}>
+        <legend className={styles.groupTitle}>{ru.room.color}</legend>
+        <div className={styles.colorChoices}>
+          {(
+            [
+              ['w', ru.room.white],
+              ['random', ru.room.colorRandom],
+              ['b', ru.room.black],
+            ] as const
+          ).map(([value, label]) => (
+            <label key={value} className={styles.colorChoice}>
+              <input
+                className={styles.colorInput}
+                type="radio"
+                value={value}
+                {...register('creatorColor')}
+              />
+              <span className={styles.colorFace}>{label}</span>
+            </label>
+          ))}
+        </div>
+      </fieldset>
+
+      <label className={styles.toggleRow}>
+        <input className={styles.toggleInput} type="checkbox" {...register('allowObservers')} />
+        <span className={styles.toggleCopy}>
+          <span className={styles.toggleLabel}>{ru.room.observers}</span>
+          <span className={styles.toggleHint}>{ru.room.observersHint}</span>
+        </span>
+        <span className={styles.toggleTrack} aria-hidden="true">
+          <span className={styles.toggleThumb} />
+        </span>
       </label>
+
       {mutation.error && (
         <p className="alert alert--error" role="alert">
-          {mutation.error instanceof ApiError
-            ? mutation.error.message
-            : ru.common.unknownError}
+          {mutation.error instanceof ApiError ? mutation.error.message : ru.common.unknownError}
         </p>
       )}
-      <button className="button" type="submit" disabled={mutation.isPending}>
-        {ru.room.create}
-      </button>
+
+      <div className={styles.actions}>
+        <button className={styles.submit} type="submit" disabled={mutation.isPending}>
+          {mutation.isPending ? ru.room.creating : ru.room.create}
+        </button>
+      </div>
     </form>
   );
 }
```

### `apps/client/src/features/create-room/ui/CreateRoomForm.module.css` — новый файл

```diff
@@ -0,0 +1,330 @@
+.form {
+  display: grid;
+  gap: 22px;
+  margin-top: 20px;
+}
+
+.group {
+  display: grid;
+  gap: 10px;
+  min-width: 0;
+  margin: 0;
+  padding: 0;
+  border: 0;
+}
+
+.groupTitle {
+  padding: 0;
+  font-size: 0.875rem;
+  color: var(--muted);
+}
+
+.presets {
+  display: grid;
+  grid-template-columns: repeat(3, minmax(0, 1fr));
+  gap: 8px;
+}
+
+.preset {
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  min-height: 48px;
+  padding: 0 10px;
+  font: inherit;
+  font-size: 1rem;
+  font-weight: 600;
+  letter-spacing: 0.01em;
+  color: var(--text);
+  background: transparent;
+  border: 1px solid var(--border);
+  border-radius: 10px;
+  cursor: pointer;
+}
+
+.preset:hover {
+  background: var(--surface-alt);
+}
+
+.preset[aria-pressed='true'] {
+  background: var(--accent-soft);
+  border-color: var(--accent);
+}
+
+.preset:focus-visible {
+  outline: 2px solid var(--accent);
+  outline-offset: 2px;
+}
+
+.customHeader {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  justify-content: space-between;
+  gap: 4px 12px;
+}
+
+.customToggle {
+  display: inline-flex;
+  align-items: center;
+  gap: 8px;
+  min-height: 44px;
+  padding: 0;
+  font: inherit;
+  font-size: 0.95rem;
+  font-weight: 500;
+  color: var(--text);
+  background: transparent;
+  border: 0;
+  cursor: pointer;
+}
+
+.customToggle:hover {
+  color: var(--brand);
+}
+
+.customToggle:focus-visible {
+  outline: 2px solid var(--accent);
+  outline-offset: 2px;
+  border-radius: 6px;
+}
+
+.chevron {
+  width: 16px;
+  height: 16px;
+  flex: none;
+}
+
+.customToggle[aria-expanded='true'] .chevron {
+  transform: rotate(180deg);
+}
+
+.customRange {
+  font-size: 0.8rem;
+  color: var(--muted);
+  font-variant-numeric: tabular-nums;
+}
+
+.customFields {
+  display: grid;
+  grid-template-columns: repeat(2, minmax(0, 1fr));
+  gap: 12px;
+  padding-top: 2px;
+}
+
+.customFields[hidden] {
+  display: none;
+}
+
+.field {
+  display: grid;
+  align-content: start;
+  gap: 6px;
+}
+
+.label {
+  font-size: 0.8rem;
+  color: var(--muted);
+}
+
+.input {
+  width: 100%;
+  min-height: 46px;
+  padding: 10px 12px;
+  font: inherit;
+  font-size: 1rem;
+  color: var(--text);
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 10px;
+  font-variant-numeric: tabular-nums;
+}
+
+.input:hover {
+  border-color: var(--muted);
+}
+
+.input:focus-visible {
+  outline: 2px solid var(--accent);
+  outline-offset: 1px;
+}
+
+.inputInvalid {
+  border-color: var(--danger);
+}
+
+.fieldError {
+  font-size: 0.8rem;
+  color: var(--danger);
+}
+
+.colorChoices {
+  display: grid;
+  grid-template-columns: repeat(3, minmax(0, 1fr));
+  gap: 8px;
+}
+
+.colorChoice {
+  position: relative;
+  display: flex;
+  min-width: 0;
+}
+
+.colorInput {
+  position: absolute;
+  inset: 0;
+  z-index: 1;
+  width: 100%;
+  height: 100%;
+  margin: 0;
+  opacity: 0;
+  cursor: pointer;
+}
+
+.colorFace {
+  display: flex;
+  align-items: center;
+  justify-content: center;
+  width: 100%;
+  min-height: 48px;
+  padding: 8px 10px;
+  font-size: 0.95rem;
+  color: var(--text);
+  text-align: center;
+  background: transparent;
+  border: 1px solid var(--border);
+  border-radius: 10px;
+}
+
+.colorChoice:hover .colorFace {
+  background: var(--surface-alt);
+}
+
+.colorInput:checked + .colorFace {
+  font-weight: 600;
+  background: var(--accent-soft);
+  border-color: var(--accent);
+}
+
+.colorInput:focus-visible + .colorFace {
+  outline: 2px solid var(--accent);
+  outline-offset: 2px;
+}
+
+.toggleRow {
+  position: relative;
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+  gap: 16px;
+  min-height: 56px;
+  padding: 8px 12px;
+  border: 1px solid var(--border);
+  border-radius: 12px;
+  cursor: pointer;
+}
+
+.toggleRow:hover {
+  background: var(--surface-alt);
+}
+
+.toggleInput {
+  position: absolute;
+  inset: 0;
+  z-index: 1;
+  width: 100%;
+  height: 100%;
+  margin: 0;
+  opacity: 0;
+  cursor: pointer;
+}
+
+.toggleCopy {
+  display: grid;
+  gap: 2px;
+  min-width: 0;
+}
+
+.toggleLabel {
+  font-size: 0.95rem;
+  font-weight: 500;
+  color: var(--text);
+}
+
+.toggleHint {
+  font-size: 0.8rem;
+  color: var(--muted);
+}
+
+.toggleTrack {
+  position: relative;
+  flex: none;
+  width: 44px;
+  height: 26px;
+  background: var(--surface-alt);
+  border: 1px solid var(--border);
+  border-radius: 999px;
+}
+
+.toggleThumb {
+  position: absolute;
+  top: 3px;
+  left: 3px;
+  width: 18px;
+  height: 18px;
+  background: var(--muted);
+  border-radius: 50%;
+}
+
+.toggleInput:checked ~ .toggleTrack {
+  background: var(--brand);
+  border-color: var(--brand);
+}
+
+.toggleInput:checked ~ .toggleTrack .toggleThumb {
+  left: 21px;
+  background: var(--primary-text);
+}
+
+.toggleInput:focus-visible ~ .toggleTrack {
+  outline: 2px solid var(--accent);
+  outline-offset: 2px;
+}
+
+.actions {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 12px;
+}
+
+.submit {
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  min-width: 220px;
+  min-height: 48px;
+  padding: 0 22px;
+  font: inherit;
+  font-size: 1rem;
+  font-weight: 600;
+  color: var(--primary-text);
+  background: var(--brand);
+  border: 1px solid var(--brand);
+  border-radius: 10px;
+  cursor: pointer;
+}
+
+.submit:hover:not(:disabled) {
+  filter: brightness(1.08);
+}
+
+.submit:focus-visible {
+  outline: 2px solid var(--accent);
+  outline-offset: 2px;
+}
+
+.submit:disabled {
+  opacity: 0.55;
+  cursor: default;
+}
```

### `apps/client/src/features/join-room/ui/JoinRoomForm.tsx` — изменён

```diff
@@ -1,38 +1,76 @@
-import { useForm } from 'react-hook-form';
+import { Controller, useForm } from 'react-hook-form';

+import { parseJoinInput } from '@/features/join-room/model/parse-room-input';
 import { useJoinRoom } from '@/features/join-room/model/use-join-room';
 import { ApiError } from '@/shared/api';
 import { ru } from '@/shared/i18n';

+import styles from './JoinRoomForm.module.css';
+
 type FormValues = { code: string };

 export function JoinRoomForm() {
-  const { register, handleSubmit } = useForm<FormValues>({ defaultValues: { code: '' } });
+  const { control, handleSubmit } = useForm<FormValues>({ defaultValues: { code: '' } });
   const mutation = useJoinRoom();

-  const submit = handleSubmit(({ code }) => mutation.mutate(code));
+  const submit = handleSubmit(({ code }) => {
+    const target = parseJoinInput(code);
+    if (target) mutation.mutate(target);
+  });

   return (
-    <form className="form" onSubmit={submit}>
-      <label className="field">
-        <span className="field__label">{ru.room.code}</span>
-        <input
-          className="field__input field__input--code"
-          type="text"
-          autoComplete="off"
-          maxLength={8}
-          {...register('code', { required: true })}
-        />
-      </label>
+    <form className={styles.form} onSubmit={submit} noValidate>
+      <p className={styles.hint}>{ru.room.joinHint}</p>
+
+      <Controller
+        name="code"
+        control={control}
+        rules={{
+          validate: (value) => Boolean(parseJoinInput(value)) || ru.room.codeInvalid,
+        }}
+        render={({ field, fieldState }) => {
+          const errorId = 'join-room-code-error';
+          return (
+            <div className={styles.field}>
+              <label className={styles.label} htmlFor="join-room-code">
+                {ru.room.codeOrLink}
+              </label>
+              <input
+                {...field}
+                id="join-room-code"
+                className={`${styles.input}${fieldState.error ? ` ${styles.inputInvalid}` : ''}`}
+                type="text"
+                inputMode="text"
+                autoComplete="off"
+                autoCapitalize="characters"
+                spellCheck={false}
+                maxLength={512}
+                placeholder={ru.room.codePlaceholder}
+                aria-invalid={fieldState.error ? true : undefined}
+                aria-describedby={fieldState.error ? errorId : undefined}
+                onChange={(event) => {
+                  const raw = event.target.value;
+                  field.onChange(/[/:]/.test(raw) ? raw : raw.toUpperCase());
+                }}
+              />
+              {fieldState.error && (
+                <span id={errorId} className={styles.error} role="alert">
+                  {fieldState.error.message}
+                </span>
+              )}
+            </div>
+          );
+        }}
+      />
+
       {mutation.error && (
         <p className="alert alert--error" role="alert">
-          {mutation.error instanceof ApiError
-            ? mutation.error.message
-            : ru.common.unknownError}
+          {mutation.error instanceof ApiError ? mutation.error.message : ru.common.unknownError}
         </p>
       )}
-      <button className="button button--ghost" type="submit" disabled={mutation.isPending}>
-        {ru.room.joinByCode}
+
+      <button className={styles.submit} type="submit" disabled={mutation.isPending}>
+        {mutation.isPending ? ru.room.joining : ru.room.joinByCode}
       </button>
     </form>
   );
```

### `apps/client/src/features/join-room/ui/JoinRoomForm.module.css` — новый файл

```diff
@@ -0,0 +1,89 @@
+.form {
+  display: grid;
+  gap: 14px;
+  margin-top: 16px;
+}
+
+.hint {
+  font-size: 0.9rem;
+  line-height: 1.45;
+  color: var(--muted);
+}
+
+.field {
+  display: grid;
+  gap: 6px;
+}
+
+.label {
+  font-size: 0.875rem;
+  color: var(--muted);
+}
+
+.input {
+  width: 100%;
+  min-height: 48px;
+  padding: 10px 12px;
+  font: inherit;
+  font-size: 1rem;
+  letter-spacing: 0.04em;
+  color: var(--text);
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 10px;
+  font-variant-numeric: tabular-nums;
+}
+
+.input::placeholder {
+  letter-spacing: normal;
+  color: var(--muted);
+  opacity: 1;
+}
+
+.input:hover {
+  border-color: var(--muted);
+}
+
+.input:focus-visible {
+  outline: 2px solid var(--accent);
+  outline-offset: 1px;
+}
+
+.inputInvalid {
+  border-color: var(--danger);
+}
+
+.error {
+  font-size: 0.8rem;
+  color: var(--danger);
+}
+
+.submit {
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  min-height: 48px;
+  padding: 0 18px;
+  font: inherit;
+  font-size: 1rem;
+  font-weight: 600;
+  color: var(--text);
+  background: transparent;
+  border: 1px solid var(--border);
+  border-radius: 10px;
+  cursor: pointer;
+}
+
+.submit:hover:not(:disabled) {
+  background: var(--surface-alt);
+}
+
+.submit:focus-visible {
+  outline: 2px solid var(--accent);
+  outline-offset: 2px;
+}
+
+.submit:disabled {
+  opacity: 0.55;
+  cursor: default;
+}
```

### `apps/client/src/features/join-room/model/use-join-room.ts` — изменён

```diff
@@ -1,17 +1,33 @@
+import type { RoomDto } from '@chess/shared';
 import { useMutation, useQueryClient } from '@tanstack/react-query';
 import { useNavigate } from 'react-router-dom';

 import { getRoomByCode, roomKey } from '@/entities/room';
+import { ROUTES } from '@/shared/lib';
+
+import type { JoinTarget } from './parse-room-input';
+
+type JoinOutcome =
+  | { kind: 'room'; id: string }
+  | { kind: 'code'; room: RoomDto };

 export function useJoinRoom() {
   const queryClient = useQueryClient();
   const navigate = useNavigate();

   return useMutation({
-    mutationFn: (code: string) => getRoomByCode(code),
-    onSuccess: (room) => {
-      queryClient.setQueryData(roomKey(room.id), room);
-      void navigate(`/room/${room.id}`);
+    mutationFn: async (target: JoinTarget): Promise<JoinOutcome> => {
+      if (target.kind === 'room') return { kind: 'room', id: target.id };
+      const room = await getRoomByCode(target.code);
+      return { kind: 'code', room };
+    },
+    onSuccess: (result) => {
+      if (result.kind === 'room') {
+        void navigate(ROUTES.roomDetail(result.id));
+        return;
+      }
+      queryClient.setQueryData(roomKey(result.room.id), result.room);
+      void navigate(ROUTES.roomDetail(result.room.id));
     },
   });
 }
```

### `apps/client/src/features/join-room/model/parse-room-input.ts` — новый файл

```diff
@@ -0,0 +1,52 @@
+const ROOM_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;
+
+export type JoinTarget = { kind: 'code'; code: string } | { kind: 'room'; id: string };
+
+export function normalizeRoomCode(value: string): string {
+  return value.trim().toUpperCase();
+}
+
+function decodeSegment(segment: string): string {
+  try {
+    return decodeURIComponent(segment);
+  } catch {
+    return segment;
+  }
+}
+
+export function parseJoinInput(raw: string, base = 'http://localhost'): JoinTarget | null {
+  const value = raw.trim();
+  if (!value) return null;
+
+  const looksLikeLink = /^https?:\/\//i.test(value) || value.startsWith('/');
+  if (looksLikeLink) {
+    let url: URL;
+    try {
+      url = new URL(value, base);
+    } catch {
+      return null;
+    }
+
+    const segments = url.pathname.split('/').filter(Boolean).map(decodeSegment);
+    if (segments.length !== 2) return null;
+
+    const [section, rawId] = segments;
+    if (section === 'rooms') {
+      const code = normalizeRoomCode(rawId);
+      return ROOM_CODE_PATTERN.test(code) ? { kind: 'code', code } : null;
+    }
+
+    if (section === 'room') {
+      const maybeCode = normalizeRoomCode(rawId);
+      if (ROOM_CODE_PATTERN.test(maybeCode)) {
+        return { kind: 'code', code: maybeCode };
+      }
+      return { kind: 'room', id: rawId };
+    }
+
+    return null;
+  }
+
+  const code = normalizeRoomCode(value);
+  return ROOM_CODE_PATTERN.test(code) ? { kind: 'code', code } : null;
+}
```

### `apps/client/src/features/friends/index.ts` — изменён

```diff
@@ -1 +1,2 @@
 export * from './ui/FriendsPanel';
+export { RoomInvitations } from './ui/RoomInvitations';
```

### `apps/client/src/features/friends/ui/RoomInvitations.tsx` — новый файл

```diff
@@ -0,0 +1,126 @@
+import { useNavigate } from 'react-router-dom';
+
+import {
+  useInvitationActions,
+  useInvitations,
+} from '@/features/friends/model/use-friends';
+import { ApiError } from '@/shared/api';
+import { ru } from '@/shared/i18n';
+import { ROUTES } from '@/shared/lib';
+
+import styles from './RoomInvitations.module.css';
+
+export function RoomInvitations() {
+  const navigate = useNavigate();
+  const invitations = useInvitations('incoming');
+  const actions = useInvitationActions();
+  const items = invitations.data ?? [];
+
+  return (
+    <div className={styles.root}>
+      <div className={styles.head}>
+        <h2 id="room-invitations-title" className="panel__title">
+          {ru.room.invitationsTitle}
+        </h2>
+        {items.length > 0 && (
+          <span className={`${styles.count} tnum`}>{items.length}</span>
+        )}
+      </div>
+
+      {invitations.isLoading && (
+        <p className={styles.state} role="status">
+          {ru.room.invitationsLoading}
+        </p>
+      )}
+
+      {invitations.isError && (
+        <div className={styles.errorState} role="alert">
+          <p>{ru.common.unknownError}</p>
+          <button
+            className={styles.secondary}
+            type="button"
+            onClick={() => void invitations.refetch()}
+          >
+            {ru.common.retry}
+          </button>
+        </div>
+      )}
+
+      {!invitations.isLoading && !invitations.isError && items.length === 0 && (
+        <p className={styles.state}>{ru.room.invitationsEmpty}</p>
+      )}
+
+      {items.length > 0 && (
+        <ul className={styles.list}>
+          {items.map((invitation) => {
+            const pending =
+              actions.answer.isPending && actions.answer.variables?.id === invitation.id;
+            const timeControl =
+              invitation.timeControlMinutes != null
+                ? `${invitation.timeControlMinutes} + ${invitation.timeControlIncrementSeconds ?? 0}`
+                : '—';
+            const inviteeColor =
+              invitation.color === 'b' ? ru.room.youPlayWhite : ru.room.youPlayBlack;
+
+            return (
+              <li
+                key={invitation.id}
+                className={styles.item}
+                aria-busy={pending || undefined}
+              >
+                <div className={styles.invitationHead}>
+                  <p className={styles.invitationText}>
+                    <strong>{invitation.inviterName ?? invitation.inviterId}</strong>{' '}
+                    {ru.room.invitationText}
+                  </p>
+                  <p className={`${styles.meta} tnum`}>
+                    <span>{timeControl}</span>
+                    <span aria-hidden="true">·</span>
+                    <span>{inviteeColor}</span>
+                  </p>
+                </div>
+                <div className={styles.actions}>
+                  <button
+                    className={styles.primary}
+                    type="button"
+                    disabled={actions.answer.isPending}
+                    onClick={() =>
+                      actions.answer.mutate(
+                        { id: invitation.id, action: 'accept' },
+                        {
+                          onSuccess: (accepted) => {
+                            if (accepted.roomId) navigate(ROUTES.roomDetail(accepted.roomId));
+                          },
+                        },
+                      )
+                    }
+                  >
+                    {ru.room.invitationAccept}
+                  </button>
+                  <button
+                    className={styles.secondary}
+                    type="button"
+                    disabled={actions.answer.isPending}
+                    onClick={() =>
+                      actions.answer.mutate({ id: invitation.id, action: 'decline' })
+                    }
+                  >
+                    {ru.room.invitationDecline}
+                  </button>
+                </div>
+              </li>
+            );
+          })}
+        </ul>
+      )}
+
+      {actions.answer.error && (
+        <p className="alert alert--error" role="alert">
+          {actions.answer.error instanceof ApiError
+            ? actions.answer.error.message
+            : ru.common.unknownError}
+        </p>
+      )}
+    </div>
+  );
+}
```

### `apps/client/src/features/friends/ui/RoomInvitations.module.css` — новый файл

```diff
@@ -0,0 +1,137 @@
+.root {
+  display: grid;
+  gap: 0;
+}
+
+.head {
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+  gap: 12px;
+}
+
+.count {
+  display: inline-grid;
+  place-items: center;
+  min-width: 24px;
+  height: 24px;
+  padding: 0 7px;
+  font-size: 0.78rem;
+  font-weight: 600;
+  color: var(--text);
+  background: var(--accent-soft);
+  border: 1px solid var(--accent);
+  border-radius: 999px;
+}
+
+.state {
+  margin-top: 14px;
+  font-size: 0.9rem;
+  line-height: 1.5;
+  color: var(--muted);
+}
+
+.errorState {
+  display: grid;
+  justify-items: start;
+  gap: 10px;
+  margin-top: 14px;
+  font-size: 0.9rem;
+  color: var(--danger);
+}
+
+.list {
+  display: grid;
+  margin: 14px 0 0;
+  padding: 0;
+  list-style: none;
+}
+
+.item {
+  display: grid;
+  gap: 10px;
+  padding: 12px 0;
+  border-top: 1px solid var(--border);
+}
+
+.item:first-child {
+  padding-top: 2px;
+  border-top: 0;
+}
+
+.invitationHead {
+  display: grid;
+  gap: 4px;
+}
+
+.invitationText {
+  font-size: 0.95rem;
+  line-height: 1.4;
+  color: var(--text);
+  overflow-wrap: anywhere;
+}
+
+.invitationText strong {
+  font-weight: 600;
+}
+
+.meta {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 4px 6px;
+  font-size: 0.85rem;
+  color: var(--muted);
+}
+
+.actions {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 8px;
+}
+
+.primary,
+.secondary {
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  min-height: 44px;
+  padding: 0 14px;
+  font: inherit;
+  font-size: 0.9rem;
+  font-weight: 600;
+  border-radius: 10px;
+  cursor: pointer;
+}
+
+.primary {
+  color: var(--primary-text);
+  background: var(--brand);
+  border: 1px solid var(--brand);
+}
+
+.primary:hover:not(:disabled) {
+  filter: brightness(1.08);
+}
+
+.secondary {
+  font-weight: 500;
+  color: var(--text);
+  background: transparent;
+  border: 1px solid var(--border);
+}
+
+.secondary:hover:not(:disabled) {
+  background: var(--surface-alt);
+}
+
+.primary:focus-visible,
+.secondary:focus-visible {
+  outline: 2px solid var(--accent);
+  outline-offset: 2px;
+}
+
+.primary:disabled,
+.secondary:disabled {
+  opacity: 0.55;
+  cursor: default;
+}
```

### `apps/client/src/shared/i18n/locales/ru.ts` — изменён

```diff
@@ -170,6 +170,28 @@ export const ru = {
     minutes: 'Минуты',
     increment: 'Прибавка, сек',
     observers: 'Наблюдатели',
+    observersHint: 'Разрешить смотреть партию',
+    customControl: 'Свой контроль',
+    customRange: '1–180 мин · 0–60 сек',
+    colorRandom: 'Случайно',
+    minutesError: 'От 1 до 180 минут',
+    incrementError: 'От 0 до 60 секунд',
+    creating: 'Создаём комнату…',
+    presetLabel: (minutes: number, incrementSeconds: number) =>
+      `${minutes} мин + ${incrementSeconds} сек`,
+    codeOrLink: 'Код комнаты или ссылка',
+    codePlaceholder: 'ABCD2345',
+    joinHint: 'Введите 8-символьный код или вставьте полную ссылку на комнату.',
+    codeInvalid: 'Проверьте код: нужно 8 символов или ссылка на комнату',
+    joining: 'Ищем комнату…',
+    invitationsTitle: 'Входящие приглашения',
+    invitationsLoading: 'Загружаем приглашения…',
+    invitationsEmpty: 'Приглашений пока нет. Когда друг позовёт за стол, оно появится здесь.',
+    invitationText: 'приглашает на партию',
+    youPlayWhite: 'Вы играете белыми',
+    youPlayBlack: 'Вы играете чёрными',
+    invitationAccept: 'Принять и войти',
+    invitationDecline: 'Отклонить',
     joinAsWhite: 'Сесть за белых',
     joinAsBlack: 'Сесть за чёрных',
     joinAsObserver: 'Наблюдать',
```

### `apps/client/src/shared/i18n/locales/en.ts` — изменён

```diff
@@ -172,6 +172,28 @@ export const en = {
     minutes: 'Minutes',
     increment: 'Increment, sec',
     observers: 'Observers',
+    observersHint: 'Allow watching the game',
+    customControl: 'Custom control',
+    customRange: '1–180 min · 0–60 sec',
+    colorRandom: 'Random',
+    minutesError: '1 to 180 minutes',
+    incrementError: '0 to 60 seconds',
+    creating: 'Creating room…',
+    presetLabel: (minutes: number, incrementSeconds: number) =>
+      `${minutes} min + ${incrementSeconds} sec`,
+    codeOrLink: 'Room code or link',
+    codePlaceholder: 'ABCD2345',
+    joinHint: 'Enter the 8-character code or paste a full room link.',
+    codeInvalid: 'Check the code: enter 8 characters or a room link',
+    joining: 'Finding room…',
+    invitationsTitle: 'Incoming invitations',
+    invitationsLoading: 'Loading invitations…',
+    invitationsEmpty: 'No invitations yet. When a friend invites you to a table, it will appear here.',
+    invitationText: 'invites you to a game',
+    youPlayWhite: 'You play White',
+    youPlayBlack: 'You play Black',
+    invitationAccept: 'Accept and enter',
+    invitationDecline: 'Decline',
     joinAsWhite: 'Take white',
     joinAsBlack: 'Take black',
     joinAsObserver: 'Watch',
```

# Changes

## 2026-12-22 — Header: единая шапка private/public, правая зона без pill-рамок, адаптив 390px

Шапка вынесена в общий `Header` с вариантами `private`/`public`: навигация с админкой и активным состоянием, чистые иконки уведомлений/языка/темы и профиль без лишних обводок, бургер с действиями аккаунта, адаптив от 360px; публичные страницы получили ту же шапку, исправлены контраст и цели auth-форм, устранены straggler-находки.

### `apps/client/src/app/layouts/Header.tsx` — новый файл

```diff
@@ -0,0 +1,164 @@
+import { useEffect, useRef, useState } from 'react';
+import { Link, NavLink, useLocation } from 'react-router-dom';
+
+import { useSession } from '@/entities/user';
+import { LogoutAllButton, LogoutButton } from '@/features/logout';
+import { BurgerMenu, HeaderNav } from '@/features/navigation';
+import { NotificationBell } from '@/features/notifications';
+import { ru } from '@/shared/i18n';
+import { ROUTES } from '@/shared/lib';
+import { LanguageToggle, ThemeToggle } from '@/shared/ui';
+
+import styles from './Header.module.css';
+
+interface HeaderProps {
+  variant: 'private' | 'public';
+}
+
+function Brand() {
+  return (
+    <Link className="brand" to={ROUTES.home} aria-label={ru.appName}>
+      <span className={styles.brandText}>{ru.appName}</span>
+    </Link>
+  );
+}
+
+function ChevronIcon() {
+  return (
+    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
+      <path
+        d="m6 9 6 6 6-6"
+        stroke="currentColor"
+        strokeWidth="2"
+        strokeLinecap="round"
+        strokeLinejoin="round"
+      />
+    </svg>
+  );
+}
+
+function PrivateHeader() {
+  const { data: user } = useSession();
+  const [accountOpen, setAccountOpen] = useState(false);
+  const accountRef = useRef<HTMLDivElement>(null);
+  const menuButtonRef = useRef<HTMLButtonElement>(null);
+  const { pathname } = useLocation();
+
+  useEffect(() => setAccountOpen(false), [pathname]);
+
+  useEffect(() => {
+    if (!accountOpen) return;
+    const onKeyDown = (event: KeyboardEvent) => {
+      if (event.key === 'Escape') {
+        setAccountOpen(false);
+        menuButtonRef.current?.focus();
+      }
+    };
+    const onPointerDown = (event: PointerEvent) => {
+      if (!accountRef.current?.contains(event.target as Node)) {
+        setAccountOpen(false);
+      }
+    };
+    window.addEventListener('keydown', onKeyDown);
+    window.addEventListener('pointerdown', onPointerDown);
+    return () => {
+      window.removeEventListener('keydown', onKeyDown);
+      window.removeEventListener('pointerdown', onPointerDown);
+    };
+  }, [accountOpen]);
+
+  const username = user?.username ?? ru.nav.menu;
+  const initial = username.slice(0, 1).toUpperCase();
+  const isAdmin = user?.role === 'admin';
+  const accountActions = (
+    <div className={styles.burgerAccount}>
+      <p className={styles.menuLabel}>{ru.nav.account}</p>
+      <LogoutButton />
+      <LogoutAllButton />
+    </div>
+  );
+
+  return (
+    <header className={styles.header}>
+      <div className={styles.inner}>
+        <div className={styles.left}>
+          <Brand />
+          <HeaderNav isAdmin={isAdmin} />
+        </div>
+        <div className={styles.right}>
+          <NotificationBell />
+          <LanguageToggle />
+          <ThemeToggle />
+          <div className={styles.account} ref={accountRef}>
+            <Link
+              className={styles.profile}
+              to={ROUTES.profile}
+              aria-label={`${ru.nav.profile}: ${username}`}
+              title={username}
+            >
+              <span className={styles.avatar} aria-hidden="true">
+                {initial}
+              </span>
+              <span className={styles.username}>{username}</span>
+            </Link>
+            <button
+              ref={menuButtonRef}
+              type="button"
+              className={styles.menuTrigger}
+              aria-label={ru.nav.accountMenu}
+              aria-haspopup="true"
+              aria-expanded={accountOpen}
+              aria-controls="header-account-menu"
+              onClick={() => setAccountOpen((open) => !open)}
+            >
+              <ChevronIcon />
+            </button>
+            {accountOpen && (
+              <div id="header-account-menu" className={styles.menu}>
+                <LogoutButton />
+                <LogoutAllButton />
+              </div>
+            )}
+          </div>
+          <BurgerMenu accountActions={accountActions} />
+        </div>
+      </div>
+    </header>
+  );
+}
+
+function PublicHeader() {
+  return (
+    <header className={styles.header}>
+      <div className={styles.inner}>
+        <Brand />
+        <div className={styles.right}>
+          <LanguageToggle />
+          <ThemeToggle />
+          <nav className={styles.guestNav} aria-label={ru.landing.navLabel}>
+            <NavLink
+              to={ROUTES.login}
+              className={({ isActive }) =>
+                `${styles.guestGhost}${isActive ? ` ${styles.guestGhostActive}` : ''}`
+              }
+            >
+              {ru.landing.login}
+            </NavLink>
+            <NavLink
+              to={ROUTES.register}
+              className={({ isActive }) =>
+                `${styles.guestPrimary}${isActive ? ` ${styles.guestPrimaryActive}` : ''}`
+              }
+            >
+              {ru.landing.register}
+            </NavLink>
+          </nav>
+        </div>
+      </div>
+    </header>
+  );
+}
+
+export function Header({ variant }: HeaderProps) {
+  return variant === 'private' ? <PrivateHeader /> : <PublicHeader />;
+}
```

### `apps/client/src/app/layouts/Header.module.css` — новый файл

```diff
@@ -0,0 +1,291 @@
+.header {
+  width: 100%;
+  background: var(--surface);
+  border-bottom: 1px solid var(--border);
+}
+
+.inner {
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+  gap: 16px;
+  width: 100%;
+  max-width: 1120px;
+  min-height: 64px;
+  margin: 0 auto;
+  padding: 0 20px;
+}
+
+.left {
+  display: flex;
+  align-items: center;
+  gap: 16px;
+  min-width: 0;
+}
+
+.right {
+  display: flex;
+  align-items: center;
+  gap: 4px;
+}
+
+.header :global(.brand) {
+  min-height: 44px;
+}
+
+.header :global(.brand)::before {
+  background: transparent;
+  border-color: transparent;
+}
+
+.brandText {
+  min-width: 0;
+}
+
+.account {
+  position: relative;
+  display: flex;
+  align-items: center;
+  margin-left: 2px;
+}
+
+.profile {
+  display: inline-flex;
+  align-items: center;
+  gap: 8px;
+  min-width: 44px;
+  min-height: 44px;
+  padding: 0 8px;
+  color: var(--text);
+  text-decoration: none;
+  border-radius: 999px;
+}
+
+.profile:hover {
+  background: var(--surface-alt);
+  text-decoration: none;
+}
+
+.avatar {
+  display: grid;
+  place-items: center;
+  flex: none;
+  width: 30px;
+  height: 30px;
+  font-size: 1rem;
+  font-weight: 600;
+  line-height: 1;
+  color: var(--text);
+  background: var(--surface-alt);
+  border-radius: 999px;
+}
+
+.username {
+  max-width: 140px;
+  overflow: hidden;
+  font-size: 1rem;
+  font-weight: 500;
+  text-overflow: ellipsis;
+  white-space: nowrap;
+}
+
+.menuTrigger {
+  display: inline-grid;
+  place-items: center;
+  width: 44px;
+  height: 44px;
+  padding: 0;
+  color: var(--muted);
+  background: transparent;
+  border: 0;
+  border-radius: 999px;
+  cursor: pointer;
+}
+
+.menuTrigger:hover {
+  color: var(--text);
+  background: var(--surface-alt);
+}
+
+.icon {
+  width: 18px;
+  height: 18px;
+}
+
+.menu {
+  position: absolute;
+  top: calc(100% + 8px);
+  right: 0;
+  z-index: 20;
+  display: grid;
+  gap: 8px;
+  min-width: 200px;
+  padding: 12px;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 12px;
+  box-shadow: var(--shadow);
+}
+
+.menu :global(.button),
+.burgerAccount :global(.button) {
+  width: 100%;
+  min-height: 44px;
+  font-size: 1rem;
+  text-align: left;
+}
+
+.menuLabel {
+  font-size: 1rem;
+  font-weight: 600;
+  color: var(--muted);
+}
+
+.burgerAccount {
+  display: grid;
+  gap: 8px;
+  margin-top: 8px;
+  padding-top: 12px;
+  border-top: 1px solid var(--border);
+}
+
+.guestNav {
+  display: flex;
+  align-items: center;
+  gap: 8px;
+  margin-left: 4px;
+}
+
+.guestGhost,
+.guestPrimary {
+  display: inline-flex;
+  align-items: center;
+  justify-content: center;
+  min-height: 44px;
+  padding: 0 16px;
+  font-size: 1rem;
+  font-weight: 600;
+  white-space: nowrap;
+  text-decoration: none;
+  border: 1px solid transparent;
+  border-radius: 10px;
+}
+
+.guestGhost {
+  color: var(--text);
+  background: transparent;
+  border-color: var(--border);
+}
+
+.guestGhost:hover {
+  background: var(--surface-alt);
+  text-decoration: none;
+}
+
+.guestGhostActive {
+  background: var(--surface-alt);
+  color: var(--text);
+}
+
+.guestPrimary {
+  color: var(--primary-text);
+  background: var(--brand);
+  border-color: var(--brand);
+}
+
+.guestPrimary:hover {
+  filter: brightness(1.08);
+  text-decoration: none;
+}
+
+.guestPrimaryActive {
+  filter: brightness(0.94);
+}
+
+.guestPrimaryActive:hover {
+  filter: brightness(0.94);
+}
+
+@media (max-width: 640px) {
+  .inner {
+    min-height: 56px;
+    padding: 0 12px;
+    gap: 8px;
+  }
+
+  .right {
+    gap: 2px;
+  }
+
+  .menuTrigger,
+  .menu {
+    display: none;
+  }
+}
+
+@media (max-width: 520px) {
+  .brandText {
+    display: none;
+  }
+
+  .header :global(.brand) {
+    justify-content: center;
+    gap: 0;
+    min-width: 44px;
+    padding: 0;
+  }
+
+  .left {
+    gap: 0;
+  }
+
+  .username {
+    display: none;
+  }
+
+  .profile {
+    justify-content: center;
+    width: 44px;
+    padding: 0;
+  }
+
+  .avatar {
+    width: 28px;
+    height: 28px;
+  }
+
+  .account {
+    margin-left: 0;
+  }
+
+  .guestNav {
+    gap: 6px;
+    margin-left: 2px;
+  }
+
+  .guestGhost,
+  .guestPrimary {
+    padding: 0 10px;
+  }
+}
+
+@media (max-width: 380px) {
+  .inner {
+    padding: 0 10px;
+    gap: 4px;
+  }
+
+  .right {
+    gap: 0;
+  }
+
+  .guestNav {
+    gap: 4px;
+    margin-left: 0;
+  }
+
+  .guestGhost,
+  .guestPrimary {
+    padding: 0 8px;
+  }
+}
```

### `apps/client/src/app/layouts/PrivateLayout.tsx` — изменён

```diff
@@ -1,80 +1,11 @@
-import { useEffect, useRef, useState } from 'react';
-import { Link, Outlet, useLocation } from 'react-router-dom';
+import { Outlet } from 'react-router-dom';

-import { useSession } from '@/entities/user';
-import { LogoutAllButton, LogoutButton } from '@/features/logout';
-import { BurgerMenu, HeaderNav } from '@/features/navigation';
-import { NotificationBell } from '@/features/notifications';
-import { ru } from '@/shared/i18n';
-import { LanguageToggle, ThemeToggle } from '@/shared/ui';
-
-import styles from './PrivateLayout.module.css';
+import { Header } from './Header';

 export function PrivateLayout() {
-  const { data: user } = useSession();
-  const [accountOpen, setAccountOpen] = useState(false);
-  const accountRef = useRef<HTMLDivElement>(null);
-  const { pathname } = useLocation();
-
-  useEffect(() => setAccountOpen(false), [pathname]);
-
-  useEffect(() => {
-    if (!accountOpen) return;
-    const onKeyDown = (event: KeyboardEvent) => {
-      if (event.key === 'Escape') setAccountOpen(false);
-    };
-    const onPointerDown = (event: PointerEvent) => {
-      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
-    };
-    window.addEventListener('keydown', onKeyDown);
-    window.addEventListener('pointerdown', onPointerDown);
-    return () => {
-      window.removeEventListener('keydown', onKeyDown);
-      window.removeEventListener('pointerdown', onPointerDown);
-    };
-  }, [accountOpen]);
-
   return (
     <div className="private-layout">
-      <header className={`header ${styles.header}`}>
-        <div className="header__left">
-          <Link className="brand" to="/">
-            {ru.appName}
-          </Link>
-          <HeaderNav />
-        </div>
-        <div className="header__side">
-          <div className="header__account" ref={accountRef}>
-            <button
-              type="button"
-              className="header__user"
-              aria-expanded={accountOpen}
-              aria-haspopup="menu"
-              onClick={() => setAccountOpen((open) => !open)}
-            >
-              {user?.username ?? ru.nav.menu}
-            </button>
-            {accountOpen && (
-              <div className="header__account-menu" role="menu">
-                <Link
-                  className="header__account-link"
-                  to="/profile"
-                  role="menuitem"
-                  onClick={() => setAccountOpen(false)}
-                >
-                  {ru.nav.profile}
-                </Link>
-                <LogoutButton />
-                <LogoutAllButton />
-              </div>
-            )}
-          </div>
-          <NotificationBell />
-          <LanguageToggle />
-          <ThemeToggle />
-          <BurgerMenu />
-        </div>
-      </header>
+      <Header variant="private" />
       <main>
         <Outlet />
       </main>
```

### `apps/client/src/app/layouts/PrivateLayout.module.css` — удалён

```diff
@@ -1,3 +0,0 @@
-.header :global(.brand) {
-  min-height: 44px;
-}
```

### `apps/client/src/app/layouts/PublicLayout.tsx` — изменён

```diff
@@ -1,8 +1,8 @@
 import { Outlet, useLocation } from 'react-router-dom';

 import { ROUTES } from '@/shared/lib';
-import { LanguageToggle, ThemeToggle } from '@/shared/ui';

+import { Header } from './Header';
 import styles from './PublicLayout.module.css';

 export function PublicLayout() {
@@ -10,14 +10,11 @@ export function PublicLayout() {
   const isLanding = pathname === ROUTES.home;

   return (
-    <div className={`${styles.layout}${isLanding ? ` ${styles.landingLayout}` : ''}`}>
-      {!isLanding && (
-        <div className={styles.theme}>
-          <LanguageToggle />
-          <ThemeToggle />
-        </div>
-      )}
-      <Outlet />
+    <div className={styles.layout}>
+      <Header variant="public" />
+      <main className={`${styles.content}${isLanding ? ` ${styles.contentLanding}` : ''}`}>
+        <Outlet />
+      </main>
     </div>
   );
 }
```

### `apps/client/src/app/layouts/PublicLayout.module.css` — изменён

```diff
@@ -1,21 +1,19 @@
 .layout {
-  position: relative;
   min-height: 100vh;
+  display: flex;
+  flex-direction: column;
+}
+
+.content {
+  flex: 1;
   display: grid;
   place-items: center;
+  width: 100%;
+  min-width: 0;
   padding: 32px 16px;
 }

-.landingLayout {
-  place-items: start center;
+.contentLanding {
+  display: block;
   padding: 0;
 }
-
-.theme {
-  position: absolute;
-  top: 16px;
-  right: 16px;
-  display: flex;
-  align-items: center;
-  gap: 8px;
-}
```

### `apps/client/src/features/navigation/model/nav-items.ts` — изменён

```diff
@@ -5,21 +5,21 @@ export interface NavItem {
   label: string;
 }

-export function headerNavItems(): NavItem[] {
+export function headerNavItems(isAdmin = false): NavItem[] {
   return [
     { to: '/room', label: ru.nav.play },
     { to: '/history', label: ru.nav.history },
     { to: '/friends', label: ru.nav.friends },
+    ...(isAdmin ? [{ to: '/admin', label: ru.nav.admin }] : []),
   ];
 }

 export function privateNavItems(isAdmin: boolean): NavItem[] {
   return [
     { to: '/', label: ru.nav.home },
-    ...headerNavItems(),
+    ...headerNavItems(isAdmin),
     { to: '/profile', label: ru.nav.profile },
     { to: '/notifications', label: ru.nav.notifications },
-    ...(isAdmin ? [{ to: '/admin', label: ru.nav.admin }] : []),
   ];
 }

```

### `apps/client/src/features/navigation/ui/HeaderNav.tsx` — изменён

```diff
@@ -3,15 +3,21 @@ import { NavLink } from 'react-router-dom';
 import { headerNavItems } from '@/features/navigation/model/nav-items';
 import { ru } from '@/shared/i18n';

-export function HeaderNav() {
+import styles from './HeaderNav.module.css';
+
+interface HeaderNavProps {
+  isAdmin?: boolean;
+}
+
+export function HeaderNav({ isAdmin = false }: HeaderNavProps) {
   return (
-    <nav className="header__nav" aria-label={ru.nav.title}>
-      {headerNavItems().map((item) => (
+    <nav className={styles.nav} aria-label={ru.nav.title}>
+      {headerNavItems(isAdmin).map((item) => (
         <NavLink
           key={item.to}
           to={item.to}
           className={({ isActive }) =>
-            `header__link${isActive ? ' header__link--active' : ''}`
+            `${styles.link}${isActive ? ` ${styles.linkActive}` : ''}`
           }
         >
           {item.label}
```

### `apps/client/src/features/navigation/ui/HeaderNav.module.css` — новый файл

```diff
@@ -0,0 +1,46 @@
+.nav {
+  display: flex;
+  align-items: center;
+  gap: 2px;
+}
+
+.link {
+  position: relative;
+  display: inline-flex;
+  align-items: center;
+  min-height: 44px;
+  padding: 0 12px;
+  font-size: 1rem;
+  font-weight: 500;
+  color: var(--muted);
+  text-decoration: none;
+  border-radius: 10px;
+}
+
+.link:hover {
+  color: var(--text);
+  text-decoration: none;
+  background: var(--surface-alt);
+}
+
+.linkActive {
+  font-weight: 600;
+  color: var(--text);
+}
+
+.linkActive::after {
+  content: '';
+  position: absolute;
+  right: 12px;
+  bottom: 4px;
+  left: 12px;
+  height: 2px;
+  background: var(--primary);
+  border-radius: 999px;
+}
+
+@media (max-width: 900px) {
+  .nav {
+    display: none;
+  }
+}
```

### `apps/client/src/features/navigation/ui/BurgerMenu.tsx` — изменён

```diff
@@ -1,22 +1,32 @@
-import { useEffect, useRef, useState } from 'react';
+import { type ReactNode, useEffect, useRef, useState } from 'react';
 import { NavLink, useLocation } from 'react-router-dom';

 import { useSession } from '@/entities/user';
 import { type NavItem, privateNavItems, publicNavItems } from '@/features/navigation/model/nav-items';
 import { ru } from '@/shared/i18n';

-export function BurgerMenu() {
+import styles from './BurgerMenu.module.css';
+
+interface BurgerMenuProps {
+  accountActions?: ReactNode;
+}
+
+export function BurgerMenu({ accountActions }: BurgerMenuProps) {
   const [open, setOpen] = useState(false);
   const { pathname } = useLocation();
   const { data: user } = useSession();
   const containerRef = useRef<HTMLDivElement>(null);
+  const buttonRef = useRef<HTMLButtonElement>(null);

   useEffect(() => setOpen(false), [pathname]);

   useEffect(() => {
     if (!open) return;
     const onKeyDown = (event: KeyboardEvent) => {
-      if (event.key === 'Escape') setOpen(false);
+      if (event.key === 'Escape') {
+        setOpen(false);
+        buttonRef.current?.focus();
+      }
     };
     const onPointerDown = (event: PointerEvent) => {
       if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
@@ -34,7 +44,7 @@ export function BurgerMenu() {
       <NavLink
         key={item.to}
         to={item.to}
-        className={({ isActive }) => `burger__link${isActive ? ' burger__link--active' : ''}`}
+        className={({ isActive }) => `${styles.link}${isActive ? ` ${styles.linkActive}` : ''}`}
         onClick={() => setOpen(false)}
       >
         {item.label}
@@ -42,24 +52,27 @@ export function BurgerMenu() {
     ));

   return (
-    <div className="burger" ref={containerRef}>
+    <div className={styles.burger} ref={containerRef}>
       <button
-        className="burger__button"
+        ref={buttonRef}
+        className={styles.button}
         type="button"
         aria-label={open ? ru.nav.close : ru.nav.menu}
         aria-expanded={open}
+        aria-controls="burger-menu-panel"
         onClick={() => setOpen((value) => !value)}
       >
-        <span />
-        <span />
-        <span />
+        <span className={styles.bar} />
+        <span className={styles.bar} />
+        <span className={styles.bar} />
       </button>
       {open && (
-        <nav className="burger__panel" aria-label={ru.nav.title}>
-          <p className="field__label">{ru.nav.sections}</p>
+        <nav id="burger-menu-panel" className={styles.panel} aria-label={ru.nav.title}>
+          <p className={styles.label}>{ru.nav.sections}</p>
           {links(privateNavItems(user?.role === 'admin'))}
-          <p className="field__label">{ru.nav.public}</p>
+          <p className={styles.label}>{ru.nav.public}</p>
           {links(publicNavItems())}
+          {accountActions}
         </nav>
       )}
     </div>
```

### `apps/client/src/features/navigation/ui/BurgerMenu.module.css` — новый файл

```diff
@@ -0,0 +1,77 @@
+.burger {
+  position: relative;
+}
+
+.button {
+  display: grid;
+  gap: 4px;
+  width: 44px;
+  height: 44px;
+  padding: 14px 11px;
+  background: transparent;
+  border: 0;
+  border-radius: 10px;
+  cursor: pointer;
+}
+
+.button:hover {
+  background: var(--surface-alt);
+}
+
+.bar {
+  display: block;
+  height: 2px;
+  background: var(--text);
+  border-radius: 999px;
+}
+
+.panel {
+  position: absolute;
+  top: calc(100% + 8px);
+  right: 0;
+  z-index: 20;
+  display: grid;
+  gap: 2px;
+  width: min(260px, calc(100vw - 32px));
+  max-height: 70vh;
+  overflow-y: auto;
+  padding: 12px;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 12px;
+  box-shadow: var(--shadow);
+}
+
+.label {
+  margin-top: 8px;
+  font-size: 1rem;
+  font-weight: 600;
+  color: var(--muted);
+}
+
+.link {
+  display: flex;
+  align-items: center;
+  min-height: 44px;
+  padding: 0 10px;
+  font-size: 1rem;
+  color: var(--text);
+  text-decoration: none;
+  border-radius: 10px;
+}
+
+.link:hover,
+.linkActive {
+  background: var(--surface-alt);
+  text-decoration: none;
+}
+
+.linkActive {
+  font-weight: 600;
+}
+
+@media (min-width: 901px) {
+  .burger {
+    display: none;
+  }
+}
```

### `apps/client/src/features/notifications/ui/NotificationBell.tsx` — изменён

```diff
@@ -19,9 +19,12 @@ export function NotificationBell() {
     previous.current = count;
   }, [count]);

+  const label =
+    count > 0 ? `${ru.notifications.title}. ${ru.notifications.newCount(count)}` : ru.notifications.title;
+
   return (
-    <Link className="notification-bell" to="/notifications" aria-label={ru.notifications.title}>
-      <svg className="notification-bell__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
+    <Link className={styles.bell} to="/notifications" aria-label={label}>
+      <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
         <path
           d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"
           stroke="currentColor"
@@ -30,8 +33,11 @@ export function NotificationBell() {
           strokeLinejoin="round"
         />
       </svg>
-      <span className="notification-bell__label">{ru.notifications.title}</span>
-      {count > 0 && <span className={`badge ${styles.badge}`}>{count}</span>}
+      {count > 0 && (
+        <span className={styles.badge} aria-hidden="true">
+          {count}
+        </span>
+      )}
     </Link>
   );
 }
```

### `apps/client/src/features/notifications/ui/NotificationBell.module.css` — изменён

```diff
@@ -1,3 +1,45 @@
+.bell {
+  position: relative;
+  display: inline-grid;
+  place-items: center;
+  width: 44px;
+  height: 44px;
+  color: var(--muted);
+  background: transparent;
+  border: 0;
+  border-radius: 999px;
+}
+
+.bell:hover {
+  color: var(--text);
+  background: var(--surface-alt);
+  text-decoration: none;
+}
+
+.icon {
+  width: 20px;
+  height: 20px;
+}
+
+.badge {
+  position: absolute;
+  top: 4px;
+  right: 2px;
+  display: grid;
+  place-items: center;
+  min-width: 20px;
+  height: 20px;
+  padding: 0 4px;
+  font-size: 1rem;
+  font-weight: 600;
+  line-height: 1;
+  font-variant-numeric: tabular-nums;
+  color: var(--surface);
+  background: var(--accent);
+  border: 1px solid var(--surface);
+  border-radius: 999px;
+}
+
 :global(:root[data-theme='light']) .badge {
   color: var(--text);
 }
```

### `apps/client/src/shared/ui/LanguageToggle.tsx` — изменён

```diff
@@ -1,5 +1,7 @@
 import { availableLocales, getLocale, ru, setLocale } from '@/shared/i18n';

+import styles from './ToggleButton.module.css';
+
 export function LanguageToggle() {
   const current = getLocale();
   const next =
@@ -8,7 +10,7 @@ export function LanguageToggle() {
   return (
     <button
       type="button"
-      className="theme-toggle"
+      className={styles.toggle}
       title={ru.language.toggle}
       aria-label={ru.language.toggle}
       onClick={() => setLocale(next)}
```

### `apps/client/src/shared/ui/ThemeToggle.tsx` — изменён

```diff
@@ -3,6 +3,36 @@ import { useEffect, useState } from 'react';
 import { ru } from '@/shared/i18n';
 import { applyTheme, getInitialTheme, saveTheme, Theme } from '@/shared/lib';

+import styles from './ToggleButton.module.css';
+
+function SunIcon() {
+  return (
+    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
+      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
+      <path
+        d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
+        stroke="currentColor"
+        strokeWidth="2"
+        strokeLinecap="round"
+      />
+    </svg>
+  );
+}
+
+function MoonIcon() {
+  return (
+    <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
+      <path
+        d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a7 7 0 1 0 11 11Z"
+        stroke="currentColor"
+        strokeWidth="2"
+        strokeLinecap="round"
+        strokeLinejoin="round"
+      />
+    </svg>
+  );
+}
+
 export function ThemeToggle() {
   const [theme, setTheme] = useState<Theme>(getInitialTheme);

@@ -14,12 +44,12 @@ export function ThemeToggle() {
   return (
     <button
       type="button"
-      className="theme-toggle"
+      className={styles.toggle}
       title={ru.theme.toggle}
       aria-label={ru.theme.toggle}
       onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
     >
-      {theme === 'dark' ? '☀' : '☾'}
+      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
     </button>
   );
 }
```

### `apps/client/src/shared/ui/ToggleButton.module.css` — новый файл

```diff
@@ -0,0 +1,26 @@
+.toggle {
+  display: inline-grid;
+  place-items: center;
+  width: 44px;
+  height: 44px;
+  padding: 0;
+  font: inherit;
+  font-size: 1rem;
+  font-weight: 600;
+  line-height: 1;
+  color: var(--muted);
+  background: transparent;
+  border: 0;
+  border-radius: 999px;
+  cursor: pointer;
+}
+
+.toggle:hover {
+  color: var(--text);
+  background: var(--surface-alt);
+}
+
+.icon {
+  width: 20px;
+  height: 20px;
+}
```

### `apps/client/src/shared/ui/AuthCard.tsx` — изменён

```diff
@@ -1,7 +1,6 @@
 import type { ReactNode } from 'react';
-import { Link } from 'react-router-dom';

-import { ru } from '@/shared/i18n';
+import styles from './AuthCard.module.css';

 interface AuthCardProps {
   title: string;
@@ -20,10 +19,7 @@ export function AuthCard({
   children,
 }: AuthCardProps) {
   return (
-    <section className="auth-card">
-      <Link className="brand" to="/">
-        {ru.appName}
-      </Link>
+    <section className={`auth-card ${styles.card}`}>
       <div className="auth-card__head">
         <h1 className="auth-card__title">{title}</h1>
         {subtitle && <p className="auth-card__subtitle">{subtitle}</p>}
@@ -31,7 +27,7 @@ export function AuthCard({
       {children}
       {(note || noteLinks) && (
         <footer className="auth-card__footer">
-          {note && <p className="auth-card__route">{note}</p>}
+          {note && <p className={`auth-card__route ${styles.route}`}>{note}</p>}
           {noteLinks && <div className="auth-card__note-links">{noteLinks}</div>}
         </footer>
       )}
```

### `apps/client/src/shared/ui/AuthCard.module.css` — новый файл

```diff
@@ -0,0 +1,26 @@
+.card :global(.button:not(.button--ghost):not(.button--danger)) {
+  background: var(--brand);
+  border-color: var(--brand);
+}
+
+.card :global(.auth-links a),
+.card :global(.auth-card__note-links a) {
+  display: inline-flex;
+  align-items: center;
+  min-height: 44px;
+  color: var(--brand);
+}
+
+.card :global(.auth-card__note-links) {
+  align-items: center;
+}
+
+.card :global(.field__toggle) {
+  display: inline-flex;
+  align-items: center;
+  min-height: 44px;
+}
+
+.route {
+  text-wrap: pretty;
+}
```

### `apps/client/src/pages/landing/ui/LandingPage.tsx` — изменён

```diff
@@ -3,7 +3,7 @@ import { Link } from 'react-router-dom';

 import { ru } from '@/shared/i18n';
 import { ROUTES } from '@/shared/lib';
-import { LanguageToggle, Piece, ThemeToggle } from '@/shared/ui';
+import { Piece } from '@/shared/ui';

 import styles from './LandingPage.module.css';

@@ -67,26 +67,6 @@ function BoardPreview() {
 export function LandingPage() {
   return (
     <div className={styles.landing}>
-      <header className={styles.header}>
-        <Link className="brand" to={ROUTES.home}>
-          {ru.appName}
-        </Link>
-        <div className={styles.headerSide}>
-          <div className={styles.toggles}>
-            <LanguageToggle />
-            <ThemeToggle />
-          </div>
-          <nav className={styles.nav} aria-label={ru.landing.navLabel}>
-            <Link className="button button--ghost" to={ROUTES.login}>
-              {ru.landing.login}
-            </Link>
-            <Link className={`button ${styles.primaryCta}`} to={ROUTES.register}>
-              {ru.landing.register}
-            </Link>
-          </nav>
-        </div>
-      </header>
-
       <main className={styles.main}>
         <section className={styles.hero}>
           <div className={styles.copy}>
```

### `apps/client/src/pages/landing/ui/LandingPage.module.css` — изменён

```diff
@@ -9,40 +9,6 @@
   min-width: 0;
 }

-.header {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: center;
-  justify-content: space-between;
-  gap: 12px 16px;
-  min-height: 44px;
-}
-
-.header :global(.brand) {
-  min-height: 44px;
-}
-
-.headerSide {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: center;
-  justify-content: flex-end;
-  gap: 8px 12px;
-}
-
-.toggles {
-  display: flex;
-  align-items: center;
-  gap: 8px;
-}
-
-.nav {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: center;
-  gap: 8px;
-}
-
 .main {
   display: flex;
   flex-direction: column;
@@ -183,6 +149,7 @@
   font-size: 1rem;
   line-height: 1.5;
   color: var(--muted);
+  text-wrap: pretty;
 }

 .footer {
@@ -256,7 +223,4 @@
     gap: 20px;
   }

-  .headerSide {
-    justify-content: flex-start;
-  }
 }
```

### `apps/client/src/shared/i18n/locales/ru.ts` — изменён

```diff
@@ -59,7 +59,7 @@ export const ru = {
   register: {
     title: 'Регистрация',
     subtitle: 'Подтверждение почты обязательно',
-    tagline: 'Почта подтверждается письмом: без неё вход недоступен.',
+    tagline: 'Почта подтверждается письмом: без неё вход недоступен.',
     step: 'Шаг',
     continue: 'Продолжить',
     back: 'Назад',
@@ -116,6 +116,8 @@ export const ru = {
     profile: 'Профиль',
     notifications: 'Уведомления',
     admin: 'Админка',
+    accountMenu: 'Меню профиля',
+    account: 'Аккаунт',
     youAreHere: 'Вы здесь',
     login: 'Вход',
     register: 'Регистрация',
```

### `apps/client/src/shared/i18n/locales/en.ts` — изменён

```diff
@@ -118,6 +118,8 @@ export const en = {
     profile: 'Profile',
     notifications: 'Notifications',
     admin: 'Administration',
+    accountMenu: 'Account menu',
+    account: 'Account',
     youAreHere: 'You are here',
     login: 'Sign in',
     register: 'Sign up',
```

## 2026-12-22 — Главная: сверка с `functionality.md`, FSD-стили, i18n и визуальный проход impeccable

Гостевой лендинг и кабинет авторизованного приведены к текущей дизайн-системе: убраны захардкоженные строки, исправлен ru/en-словарь (отсутствовал default-экспорт `en`), добавлены состояния сессий, адаптив, контраст AA и цели ≥44px в обеих темах.

### `apps/client/src/app/layouts/PrivateLayout.tsx` — изменён

```diff
@@ -8,6 +8,8 @@ import { NotificationBell } from '@/features/notifications';
 import { ru } from '@/shared/i18n';
 import { LanguageToggle, ThemeToggle } from '@/shared/ui';
 
+import styles from './PrivateLayout.module.css';
+
 export function PrivateLayout() {
   const { data: user } = useSession();
   const [accountOpen, setAccountOpen] = useState(false);
@@ -34,7 +36,7 @@ export function PrivateLayout() {
 
   return (
     <div className="private-layout">
-      <header className="header">
+      <header className={`header ${styles.header}`}>
         <div className="header__left">
           <Link className="brand" to="/">
             {ru.appName}
```

### `apps/client/src/app/layouts/PublicLayout.tsx` — изменён

```diff
@@ -1,14 +1,22 @@
-import { Outlet } from 'react-router-dom';
+import { Outlet, useLocation } from 'react-router-dom';
 
+import { ROUTES } from '@/shared/lib';
 import { LanguageToggle, ThemeToggle } from '@/shared/ui';
 
+import styles from './PublicLayout.module.css';
+
 export function PublicLayout() {
+  const { pathname } = useLocation();
+  const isLanding = pathname === ROUTES.home;
+
   return (
-    <div className="public-layout">
-      <div className="public-layout__theme">
-        <LanguageToggle />
-        <ThemeToggle />
-      </div>
+    <div className={`${styles.layout}${isLanding ? ` ${styles.landingLayout}` : ''}`}>
+      {!isLanding && (
+        <div className={styles.theme}>
+          <LanguageToggle />
+          <ThemeToggle />
+        </div>
+      )}
       <Outlet />
     </div>
   );
```

### `apps/client/src/features/notifications/ui/NotificationBell.tsx` — изменён

```diff
@@ -5,6 +5,8 @@ import { useUnreadCount } from '@/features/notifications/model/use-notifications
 import { ru } from '@/shared/i18n';
 import { showBrowserNotification } from '@/shared/lib/browser-notifications';
 
+import styles from './NotificationBell.module.css';
+
 export function NotificationBell() {
   const { data } = useUnreadCount();
   const count = data?.count ?? 0;
@@ -29,7 +31,7 @@ export function NotificationBell() {
         />
       </svg>
       <span className="notification-bell__label">{ru.notifications.title}</span>
-      {count > 0 && <span className="badge">{count}</span>}
+      {count > 0 && <span className={`badge ${styles.badge}`}>{count}</span>}
     </Link>
   );
 }
```

### `apps/client/src/features/sessions/ui/SessionsPanel.tsx` — изменён

```diff
@@ -1,33 +1,75 @@
 import { useRevokeSession, useSessions } from '@/features/sessions/model/use-sessions';
-import { ru } from '@/shared/i18n';
+import { getLocale, ru } from '@/shared/i18n';
 import { errorMessage } from '@/shared/lib';
-import { Alert } from '@/shared/ui';
+
+import styles from './SessionsPanel.module.css';
+
+function formatSessionDate(value: string, locale: string): string {
+  const date = new Date(value);
+  if (Number.isNaN(date.getTime())) return value;
+  return new Intl.DateTimeFormat(locale, {
+    day: '2-digit',
+    month: '2-digit',
+    year: 'numeric',
+    hour: '2-digit',
+    minute: '2-digit',
+  }).format(date);
+}
 
 export function SessionsPanel() {
   const sessionsQuery = useSessions();
   const revokeMutation = useRevokeSession();
+  const locale = getLocale();
+  const sessions = sessionsQuery.data ?? [];
+  const revokingId = revokeMutation.isPending ? revokeMutation.variables : undefined;
 
   return (
-    <section className="panel">
-      <h2 className="panel__title">{ru.sessions.title}</h2>
-
-      {sessionsQuery.isPending && <p>{ru.common.loading}</p>}
-      {sessionsQuery.isError && <Alert>{errorMessage(sessionsQuery.error)}</Alert>}
-
-      {sessionsQuery.data && (
-        <ul className="sessions">
-          {sessionsQuery.data.map((session) => (
-            <li className="sessions__item" key={session.id}>
-              <div>
-                <span className="sessions__device">
+    <section className={styles.card} aria-labelledby="sessions-title">
+      <div className={styles.head}>
+        <h2 className={styles.title} id="sessions-title">
+          {ru.sessions.title}
+        </h2>
+      </div>
+
+      {sessionsQuery.isPending && (
+        <p className={styles.status} role="status">
+          {ru.common.loading}
+        </p>
+      )}
+
+      {sessionsQuery.isError && (
+        <div className={styles.error}>
+          <p className={styles.alert} role="alert">
+            {errorMessage(sessionsQuery.error)}
+          </p>
+          <button
+            className="button button--ghost"
+            type="button"
+            onClick={() => void sessionsQuery.refetch()}
+          >
+            {ru.common.retry}
+          </button>
+        </div>
+      )}
+
+      {sessionsQuery.data && sessions.length === 0 && (
+        <p className={styles.status}>{ru.sessions.empty}</p>
+      )}
+
+      {sessionsQuery.data && sessions.length > 0 && (
+        <ul className={styles.list}>
+          {sessions.map((session) => (
+            <li className={styles.item} key={session.id}>
+              <div className={styles.meta}>
+                <span className={styles.device}>
                   {session.userAgent ?? ru.sessions.unknownDevice}
                 </span>
-                <span className="sessions__date">
-                  {new Date(session.lastUsedAt).toLocaleString('ru-RU')}
+                <span className={styles.date}>
+                  {formatSessionDate(session.lastUsedAt, locale)}
                 </span>
               </div>
               {session.current ? (
-                <span className="badge">{ru.sessions.current}</span>
+                <span className={styles.current}>{ru.sessions.current}</span>
               ) : (
                 <button
                   type="button"
@@ -35,13 +77,19 @@ export function SessionsPanel() {
                   disabled={revokeMutation.isPending}
                   onClick={() => revokeMutation.mutate(session.id)}
                 >
-                  {ru.sessions.revoke}
+                  {revokingId === session.id ? ru.common.loading : ru.sessions.revoke}
                 </button>
               )}
             </li>
           ))}
         </ul>
       )}
+
+      {revokeMutation.isError && (
+        <p className={styles.alert} role="alert">
+          {errorMessage(revokeMutation.error)}
+        </p>
+      )}
     </section>
   );
 }
```

### `apps/client/src/pages/home/ui/HomePage.tsx` — изменён

```diff
@@ -3,6 +3,9 @@ import { Link } from 'react-router-dom';
 import { useSession } from '@/entities/user';
 import { SessionsPanel } from '@/features/sessions';
 import { ru } from '@/shared/i18n';
+import { ROUTES } from '@/shared/lib';
+
+import styles from './HomePage.module.css';
 
 export function HomePage() {
   const { data: user } = useSession();
@@ -12,49 +15,52 @@ export function HomePage() {
   }
 
   return (
-    <div className="page page--wide home-dashboard">
-      <section className="home-hero">
-        <div className="hub-heading">
-          <h1 className="page-title">
+    <div className={styles.page}>
+      <section className={styles.hero}>
+        <div className={styles.heading}>
+          <h1 className={styles.title}>
             {ru.home.yourTable} {user.username}
           </h1>
-          <p className="hub-subtitle">{ru.room.hubSubtitle}</p>
+          <p className={styles.subtitle}>{ru.room.hubSubtitle}</p>
         </div>
-        <div className="home-hero__actions">
-          <Link className="button button--large" to="/room">
+        <div className={styles.actions}>
+          <Link className={`button button--large ${styles.primaryCta}`} to={ROUTES.room}>
             {ru.home.play}
           </Link>
-          <Link className="button button--ghost button--large" to="/history">
+          <Link className="button button--ghost button--large" to={ROUTES.history}>
             {ru.home.history}
           </Link>
         </div>
       </section>
 
-      <div className="home-grid">
-        <aside className="home-card" aria-label={ru.home.title}>
-          <div className="home-card__head">
-            <h2 className="panel__title">{ru.home.profile}</h2>
-            <Link className="button button--ghost button--small" to="/profile">
-              {ru.nav.profile}
+      <div className={styles.grid}>
+        <section className={styles.card} aria-labelledby="home-profile-title">
+          <div className={styles.cardHead}>
+            <h2 className={styles.cardTitle} id="home-profile-title">
+              {ru.home.profile}
+            </h2>
+            <Link className="button button--ghost" to={ROUTES.profile}>
+              {ru.home.openProfile}
             </Link>
           </div>
-          <div className="home-ledger__row">
-            <span>{ru.home.role}</span>
-            <strong>{user.role === 'admin' ? ru.home.roleAdmin : ru.home.rolePlayer}</strong>
-          </div>
-          <div className="home-ledger__row">
-            <span>{ru.home.email}</span>
-            <strong>
-              {user.email}{' '}
-              {user.emailVerified && <span className="badge">{ru.home.verified}</span>}
-            </strong>
-          </div>
-        </aside>
-
-        <section className="home-card">
-          <h2 className="panel__title">{ru.sessions.title}</h2>
-          <SessionsPanel />
+          <dl className={styles.ledger}>
+            <div className={styles.row}>
+              <dt className={styles.label}>{ru.home.role}</dt>
+              <dd className={styles.value}>
+                <strong>{user.role === 'admin' ? ru.home.roleAdmin : ru.home.rolePlayer}</strong>
+              </dd>
+            </div>
+            <div className={styles.row}>
+              <dt className={styles.label}>{ru.home.email}</dt>
+              <dd className={`${styles.value} ${styles.valueWrap}`}>
+                <strong className={styles.email}>{user.email}</strong>
+                {user.emailVerified && <span className={styles.verified}>{ru.home.verified}</span>}
+              </dd>
+            </div>
+          </dl>
         </section>
+
+        <SessionsPanel />
       </div>
     </div>
   );
```

### `apps/client/src/pages/landing/ui/LandingPage.tsx` — изменён

```diff
@@ -1,99 +1,132 @@
+import type { Color, PieceType } from '@chess/shared';
 import { Link } from 'react-router-dom';
 
-import { getLocale, ru } from '@/shared/i18n';
+import { ru } from '@/shared/i18n';
+import { ROUTES } from '@/shared/lib';
+import { LanguageToggle, Piece, ThemeToggle } from '@/shared/ui';
 
-const PREVIEW_SQUARES = Array.from({ length: 16 }, (_, idx) => {
-  const row = Math.floor(idx / 4);
-  const col = idx % 4;
-  return (row + col) % 2 === 1;
-});
+import styles from './LandingPage.module.css';
 
-export function LandingPage() {
-  const isRu = getLocale() === 'ru';
+const PREVIEW_ROWS = [
+  'r.bqk.nr',
+  'pppp.ppp',
+  '..n.....',
+  '..b.p...',
+  '..B.P...',
+  '.....N..',
+  'PPPP.PPP',
+  'RN.QKB.R',
+];
+
+const PREVIEW_LAST_MOVE = new Set(['f8', 'c5']);
+const FILES = 'abcdefgh';
+const PIECE_TYPES: Record<string, PieceType> = {
+  p: 'p',
+  n: 'n',
+  b: 'b',
+  r: 'r',
+  q: 'q',
+  k: 'k',
+};
+
+const FEATURES = [
+  { index: '01', ...ru.landing.features.rooms },
+  { index: '02', ...ru.landing.features.clocks },
+  { index: '03', ...ru.landing.features.archive },
+];
 
+function BoardPreview() {
   return (
-    <div className="landing">
-      <header className="landing__header">
-        <span className="brand">{ru.appName}</span>
-        <nav className="landing__nav" aria-label="Auth">
-          <Link className="button button--ghost" to="/login">
-            {isRu ? 'Войти' : 'Sign in'}
-          </Link>
-          <Link className="button" to="/register">
-            {isRu ? 'Регистрация' : 'Sign up'}
-          </Link>
-        </nav>
-      </header>
+    <div className={styles.board} aria-hidden="true">
+      {PREVIEW_ROWS.flatMap((row, rowIndex) =>
+        Array.from(row).map((cell, colIndex) => {
+          const square = `${FILES[colIndex]}${8 - rowIndex}`;
+          const dark = (rowIndex + colIndex) % 2 === 1;
+          const isPiece = cell !== '.';
+          const pieceType = isPiece ? PIECE_TYPES[cell.toLowerCase()] : null;
+          const pieceColor: Color = cell === cell.toUpperCase() ? 'w' : 'b';
+          const classes = [
+            styles.square,
+            dark ? styles.squareDark : styles.squareLight,
+            PREVIEW_LAST_MOVE.has(square) ? styles.squareLast : '',
+          ]
+            .filter(Boolean)
+            .join(' ');
+
+          return (
+            <span key={square} className={classes}>
+              {pieceType && <Piece type={pieceType} color={pieceColor} className={styles.piece} />}
+            </span>
+          );
+        }),
+      )}
+    </div>
+  );
+}
 
-      <main className="landing__hero">
-        <div className="landing__copy">
-          <span className="landing__eyebrow">
-            {isRu ? 'Онлайн-шахматы без лишнего шума' : 'Online chess without the clutter'}
-          </span>
-          <h1 className="landing__title">
-            {isRu
-              ? 'Играйте в классику и блиц в чистом интерфейсе'
-              : 'Play classical and blitz in a clean interface'}
-          </h1>
-          <p className="landing__subtitle">
-            {isRu
-              ? 'Создавайте комнаты по коду, следите за временем с точностью до миллисекунд и разбирайте историю партий.'
-              : 'Create rooms by code, track clocks with millisecond precision, and review your game history.'}
-          </p>
-          <div className="landing__actions">
-            <Link className="button button--large" to="/register">
-              {isRu ? 'Начать играть' : 'Start playing'}
+export function LandingPage() {
+  return (
+    <div className={styles.landing}>
+      <header className={styles.header}>
+        <Link className="brand" to={ROUTES.home}>
+          {ru.appName}
+        </Link>
+        <div className={styles.headerSide}>
+          <div className={styles.toggles}>
+            <LanguageToggle />
+            <ThemeToggle />
+          </div>
+          <nav className={styles.nav} aria-label={ru.landing.navLabel}>
+            <Link className="button button--ghost" to={ROUTES.login}>
+              {ru.landing.login}
             </Link>
-            <Link className="button button--ghost button--large" to="/login">
-              {isRu ? 'Войти' : 'Sign in'}
+            <Link className={`button ${styles.primaryCta}`} to={ROUTES.register}>
+              {ru.landing.register}
             </Link>
-          </div>
+          </nav>
         </div>
+      </header>
 
-        <div className="landing__visual" aria-hidden="true">
-          <div className="landing-board">
-            {PREVIEW_SQUARES.map((dark, i) => (
-              <span
-                key={i}
-                className={`landing-board__sq ${dark ? 'landing-board__sq--dark' : 'landing-board__sq--light'}`}
-              />
-            ))}
+      <main className={styles.main}>
+        <section className={styles.hero}>
+          <div className={styles.copy}>
+            <p className={styles.eyebrow}>{ru.landing.eyebrow}</p>
+            <h1 className={styles.title}>{ru.landing.title}</h1>
+            <p className={styles.subtitle}>{ru.landing.subtitle}</p>
+            <div className={styles.actions}>
+              <Link className={`button button--large ${styles.primaryCta}`} to={ROUTES.register}>
+                {ru.landing.start}
+              </Link>
+              <Link className="button button--ghost button--large" to={ROUTES.login}>
+                {ru.landing.login}
+              </Link>
+            </div>
           </div>
-        </div>
-      </main>
+          <div className={styles.visual}>
+            <BoardPreview />
+          </div>
+        </section>
 
-      <section className="landing__features">
-        <article className="landing-feature">
-          <h2 className="landing-feature__title">
-            {isRu ? 'Комнаты по коду' : 'Room codes'}
-          </h2>
-          <p className="landing-feature__text">
-            {isRu
-              ? 'Мгновенное создание стола с нужным контролем времени и приглашением друга.'
-              : 'Instant table setup with custom time control and friend invites.'}
-          </p>
-        </article>
-        <article className="landing-feature">
-          <h2 className="landing-feature__title">
-            {isRu ? 'Живые часы и премувы' : 'Live clocks & premoves'}
-          </h2>
-          <p className="landing-feature__text">
-            {isRu
-              ? 'Синхронизация по серверу и плавный отклик доски в реальном времени.'
-              : 'Server-synced clocks and responsive real-time board.'}
-          </p>
-        </article>
-        <article className="landing-feature">
-          <h2 className="landing-feature__title">
-            {isRu ? 'Архив партий' : 'Game archive'}
+        <section className={styles.features} aria-labelledby="landing-features-title">
+          <h2 className={styles.srOnly} id="landing-features-title">
+            {ru.landing.featuresLabel}
           </h2>
-          <p className="landing-feature__text">
-            {isRu
-              ? 'Полная история ходов в SAN и разбор завершённых игр.'
-              : 'Full SAN move history and review of completed games.'}
-          </p>
-        </article>
-      </section>
+          {FEATURES.map((feature) => (
+            <article className={styles.feature} key={feature.index}>
+              <span className={styles.featureIndex}>{feature.index}</span>
+              <h3 className={styles.featureTitle}>{feature.title}</h3>
+              <p className={styles.featureText}>{feature.text}</p>
+            </article>
+          ))}
+        </section>
+      </main>
+
+      <footer className={styles.footer}>
+        <span>{ru.appName}</span>
+        <Link className={styles.footerLink} to={ROUTES.privacy}>
+          {ru.landing.privacy}
+        </Link>
+      </footer>
     </div>
   );
 }
```

### `apps/client/src/shared/i18n/locales/en.ts` — изменён

```diff
@@ -14,6 +14,7 @@ export const en = {
     networkError: 'Server is unavailable. Check your connection.',
     unknownError: 'Something went wrong. Try again.',
     dismiss: 'Dismiss',
+    retry: 'Retry',
   },
   theme: {
     toggle: 'Toggle theme',
@@ -21,6 +22,32 @@ export const en = {
   language: {
     toggle: 'Change language',
   },
+  landing: {
+    navLabel: 'Navigation',
+    login: 'Sign in',
+    register: 'Sign up',
+    eyebrow: 'Online chess without the clutter',
+    title: 'Play classical and blitz in a clean interface',
+    subtitle:
+      'Create rooms by code, track clocks with millisecond precision, and review your game history.',
+    start: 'Start playing',
+    featuresLabel: 'Features',
+    features: {
+      rooms: {
+        title: 'Room codes',
+        text: 'Instant table setup with custom time control and friend invites.',
+      },
+      clocks: {
+        title: 'Live clocks & premoves',
+        text: 'Server-synced clocks and responsive real-time board.',
+      },
+      archive: {
+        title: 'Game archive',
+        text: 'Full SAN move history and review of completed games.',
+      },
+    },
+    privacy: 'Privacy policy',
+  },
   login: {
     title: 'Sign in',
     subtitle: 'Email or username and password',
@@ -116,6 +143,7 @@ export const en = {
     history: 'History',
     friends: 'Friends',
     profile: 'Profile',
+    openProfile: 'Open',
     admin: 'Administration',
     notifications: 'Notifications',
   },
@@ -458,3 +486,5 @@ export const en = {
     back: 'Back to sign up',
   },
 } satisfies Messages;
+
+export default en;
```

### `apps/client/src/shared/i18n/locales/ru.ts` — изменён

```diff
@@ -12,6 +12,7 @@ export const ru = {
     networkError: 'Сервер недоступен. Проверьте подключение.',
     unknownError: 'Что-то пошло не так. Попробуйте ещё раз.',
     dismiss: 'Закрыть',
+    retry: 'Повторить',
   },
   theme: {
     toggle: 'Переключить тему',
@@ -19,6 +20,32 @@ export const ru = {
   language: {
     toggle: 'Сменить язык',
   },
+  landing: {
+    navLabel: 'Навигация',
+    login: 'Войти',
+    register: 'Регистрация',
+    eyebrow: 'Онлайн-шахматы без лишнего шума',
+    title: 'Играйте в классику и блиц в чистом интерфейсе',
+    subtitle:
+      'Создавайте комнаты по коду, следите за временем с точностью до миллисекунд и разбирайте историю партий.',
+    start: 'Начать играть',
+    featuresLabel: 'Возможности',
+    features: {
+      rooms: {
+        title: 'Комнаты по коду',
+        text: 'Мгновенное создание стола с нужным контролем времени и приглашением друга.',
+      },
+      clocks: {
+        title: 'Живые часы и премувы',
+        text: 'Синхронизация по серверу и плавный отклик доски в реальном времени.',
+      },
+      archive: {
+        title: 'Архив партий',
+        text: 'Полная история ходов в SAN и разбор завершённых игр.',
+      },
+    },
+    privacy: 'Политика конфиденциальности',
+  },
   login: {
     title: 'Вход',
     subtitle: 'Почта или имя и пароль',
@@ -114,6 +141,7 @@ export const ru = {
     history: 'История',
     friends: 'Друзья',
     profile: 'Профиль',
+    openProfile: 'Открыть',
     admin: 'Админка',
     notifications: 'Уведомления',
   },
```

### `apps/client/src/app/layouts/PrivateLayout.module.css` — новый файл

```diff
@@ -0,0 +1,3 @@
+.header :global(.brand) {
+  min-height: 44px;
+}
```

### `apps/client/src/app/layouts/PublicLayout.module.css` — новый файл

```diff
@@ -0,0 +1,21 @@
+.layout {
+  position: relative;
+  min-height: 100vh;
+  display: grid;
+  place-items: center;
+  padding: 32px 16px;
+}
+
+.landingLayout {
+  place-items: start center;
+  padding: 0;
+}
+
+.theme {
+  position: absolute;
+  top: 16px;
+  right: 16px;
+  display: flex;
+  align-items: center;
+  gap: 8px;
+}
```

### `apps/client/src/features/notifications/ui/NotificationBell.module.css` — новый файл

```diff
@@ -0,0 +1,3 @@
+:global(:root[data-theme='light']) .badge {
+  color: var(--text);
+}
```

### `apps/client/src/features/sessions/ui/SessionsPanel.module.css` — новый файл

```diff
@@ -0,0 +1,101 @@
+.card {
+  display: flex;
+  flex-direction: column;
+  gap: 16px;
+  min-width: 0;
+  padding: 24px;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 16px;
+}
+
+.head {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  justify-content: space-between;
+  gap: 12px;
+}
+
+.title {
+  font-size: 1.15rem;
+  font-weight: 600;
+  line-height: 1.3;
+}
+
+.status {
+  font-size: 1rem;
+  color: var(--muted);
+}
+
+.list {
+  display: grid;
+  margin: 0;
+  padding: 0;
+  list-style: none;
+  border-top: 1px solid var(--border);
+}
+
+.item {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  justify-content: space-between;
+  gap: 12px 16px;
+  padding: 14px 0;
+  border-bottom: 1px solid var(--border);
+  min-width: 0;
+}
+
+.meta {
+  display: grid;
+  gap: 4px;
+  min-width: 0;
+}
+
+.device {
+  font-size: 1rem;
+  font-weight: 600;
+  overflow-wrap: anywhere;
+}
+
+.date {
+  font-size: 1rem;
+  color: var(--muted);
+  font-variant-numeric: tabular-nums;
+}
+
+.current {
+  display: inline-flex;
+  align-items: center;
+  padding: 2px 8px;
+  font-size: 1rem;
+  font-weight: 500;
+  color: var(--text);
+  background: var(--accent-soft);
+  border: 1px solid var(--border);
+  border-radius: 999px;
+}
+
+.error {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 10px;
+}
+
+.alert {
+  flex: 1 1 220px;
+  padding: 10px 12px;
+  font-size: 1rem;
+  color: var(--text);
+  background: var(--danger-bg);
+  border: 1px solid var(--danger);
+  border-radius: 10px;
+}
+
+@media (max-width: 640px) {
+  .card {
+    padding: 16px;
+  }
+}
```

### `apps/client/src/pages/home/ui/HomePage.module.css` — новый файл

```diff
@@ -0,0 +1,156 @@
+.page {
+  display: flex;
+  flex-direction: column;
+  gap: 24px;
+  width: 100%;
+  max-width: 1120px;
+  margin: 0 auto;
+  padding: 24px 20px 48px;
+  min-width: 0;
+}
+
+.hero {
+  display: grid;
+  gap: 16px;
+  padding: 8px 0;
+}
+
+.heading {
+  display: grid;
+  gap: 8px;
+}
+
+.title {
+  font-size: 1.6rem;
+  font-weight: 700;
+  line-height: 1.2;
+  letter-spacing: -0.01em;
+}
+
+.subtitle {
+  font-size: 1rem;
+  color: var(--muted);
+}
+
+.actions {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 12px;
+}
+
+.page .primaryCta {
+  color: var(--primary-text);
+  background: var(--brand);
+  border-color: var(--brand);
+}
+
+.grid {
+  display: grid;
+  grid-template-columns: repeat(2, minmax(0, 1fr));
+  gap: 20px;
+  align-items: start;
+}
+
+.card {
+  display: flex;
+  flex-direction: column;
+  gap: 16px;
+  min-width: 0;
+  padding: 24px;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 16px;
+}
+
+.cardHead {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  justify-content: space-between;
+  gap: 12px;
+}
+
+.cardTitle {
+  font-size: 1.15rem;
+  font-weight: 600;
+  line-height: 1.3;
+}
+
+.ledger {
+  display: grid;
+  border-top: 1px solid var(--border);
+}
+
+.row {
+  display: flex;
+  align-items: baseline;
+  justify-content: space-between;
+  gap: 16px;
+  padding: 14px 0;
+  border-bottom: 1px solid var(--border);
+  min-width: 0;
+}
+
+.label {
+  color: var(--muted);
+  font-size: 1rem;
+}
+
+.value {
+  display: flex;
+  justify-content: flex-end;
+  gap: 8px;
+  min-width: 0;
+  font-size: 1rem;
+  text-align: right;
+}
+
+.valueWrap {
+  flex-wrap: wrap;
+  align-items: center;
+}
+
+.email {
+  min-width: 0;
+  overflow-wrap: anywhere;
+  font-variant-numeric: tabular-nums;
+}
+
+.verified {
+  display: inline-flex;
+  align-items: center;
+  padding: 2px 8px;
+  font-size: 1rem;
+  font-weight: 500;
+  white-space: nowrap;
+  color: var(--text);
+  background: var(--accent-soft);
+  border: 1px solid var(--border);
+  border-radius: 999px;
+}
+
+@media (max-width: 900px) {
+  .grid {
+    grid-template-columns: minmax(0, 1fr);
+  }
+}
+
+@media (max-width: 640px) {
+  .page {
+    padding: 16px 16px 40px;
+  }
+
+  .card {
+    padding: 16px;
+  }
+
+  .row {
+    flex-wrap: wrap;
+    gap: 4px 16px;
+  }
+
+  .value {
+    justify-content: flex-start;
+    text-align: left;
+  }
+}
```

### `apps/client/src/pages/landing/ui/LandingPage.module.css` — новый файл

```diff
@@ -0,0 +1,262 @@
+.landing {
+  width: 100%;
+  max-width: 1120px;
+  margin: 0 auto;
+  padding: 24px 20px 48px;
+  display: flex;
+  flex-direction: column;
+  gap: 48px;
+  min-width: 0;
+}
+
+.header {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  justify-content: space-between;
+  gap: 12px 16px;
+  min-height: 44px;
+}
+
+.header :global(.brand) {
+  min-height: 44px;
+}
+
+.headerSide {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  justify-content: flex-end;
+  gap: 8px 12px;
+}
+
+.toggles {
+  display: flex;
+  align-items: center;
+  gap: 8px;
+}
+
+.nav {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 8px;
+}
+
+.main {
+  display: flex;
+  flex-direction: column;
+  gap: 48px;
+  min-width: 0;
+}
+
+.hero {
+  display: grid;
+  grid-template-columns: minmax(0, 1.15fr) minmax(280px, 400px);
+  align-items: center;
+  gap: 32px 48px;
+}
+
+.copy {
+  display: flex;
+  flex-direction: column;
+  align-items: flex-start;
+  gap: 16px;
+  min-width: 0;
+}
+
+.eyebrow {
+  font-size: 1rem;
+  font-weight: 600;
+  letter-spacing: 0.06em;
+  text-transform: uppercase;
+  color: var(--brand);
+}
+
+.title {
+  max-width: 22ch;
+  font-size: 1.6rem;
+  font-weight: 700;
+  line-height: 1.2;
+  letter-spacing: -0.01em;
+}
+
+.subtitle {
+  max-width: 54ch;
+  font-size: 1rem;
+  line-height: 1.5;
+  color: var(--muted);
+}
+
+.actions {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 12px;
+  margin-top: 8px;
+}
+
+.landing .primaryCta {
+  color: var(--primary-text);
+  background: var(--brand);
+  border-color: var(--brand);
+}
+
+.visual {
+  display: flex;
+  justify-content: center;
+  min-width: 0;
+}
+
+.board {
+  width: 100%;
+  max-width: 400px;
+  padding: 6px;
+  display: grid;
+  grid-template-columns: repeat(8, minmax(0, 1fr));
+  background: var(--wood);
+  border: 1px solid var(--border);
+  border-radius: 12px;
+}
+
+.square {
+  position: relative;
+  display: grid;
+  place-items: center;
+  aspect-ratio: 1;
+  min-width: 0;
+  overflow: hidden;
+}
+
+.squareLight {
+  background: var(--board-light);
+}
+
+.squareDark {
+  background: var(--board-dark);
+}
+
+.squareLast::before {
+  content: '';
+  position: absolute;
+  inset: 0;
+  z-index: 0;
+  background: var(--accent);
+  opacity: 0.28;
+}
+
+.piece {
+  position: relative;
+  z-index: 1;
+  width: 84%;
+  height: 84%;
+}
+
+.features {
+  display: grid;
+  grid-template-columns: repeat(3, minmax(0, 1fr));
+  gap: 24px;
+}
+
+.feature {
+  display: flex;
+  flex-direction: column;
+  gap: 8px;
+  padding-top: 16px;
+  border-top: 1px solid var(--border);
+  min-width: 0;
+}
+
+.featureIndex {
+  font-size: 1rem;
+  font-weight: 600;
+  color: var(--muted);
+  font-variant-numeric: tabular-nums;
+}
+
+.featureTitle {
+  font-size: 1.15rem;
+  font-weight: 600;
+  line-height: 1.3;
+}
+
+.featureText {
+  font-size: 1rem;
+  line-height: 1.5;
+  color: var(--muted);
+}
+
+.footer {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  justify-content: space-between;
+  gap: 8px 16px;
+  padding-top: 16px;
+  font-size: 1rem;
+  color: var(--muted);
+  border-top: 1px solid var(--border);
+}
+
+.footerLink {
+  display: inline-flex;
+  align-items: center;
+  min-height: 44px;
+  color: var(--muted);
+  text-decoration: underline;
+  text-underline-offset: 3px;
+}
+
+.footerLink:hover {
+  color: var(--text);
+}
+
+.srOnly {
+  position: absolute;
+  width: 1px;
+  height: 1px;
+  padding: 0;
+  margin: -1px;
+  overflow: hidden;
+  clip: rect(0, 0, 0, 0);
+  white-space: nowrap;
+  border: 0;
+}
+
+@media (max-width: 900px) {
+  .hero {
+    grid-template-columns: minmax(0, 1fr) minmax(240px, 320px);
+    gap: 24px 32px;
+  }
+}
+
+@media (max-width: 760px) {
+  .landing {
+    padding: 20px 20px 40px;
+    gap: 36px;
+  }
+
+  .main {
+    gap: 36px;
+  }
+
+  .hero {
+    grid-template-columns: minmax(0, 1fr);
+  }
+
+  .visual {
+    order: -1;
+  }
+
+  .board {
+    max-width: 300px;
+  }
+
+  .features {
+    grid-template-columns: minmax(0, 1fr);
+    gap: 20px;
+  }
+
+  .headerSide {
+    justify-content: flex-start;
+  }
+}
```

Обновлён граф кода: `graphify update .` (`graphify-out/*` — генерируемые артефакты, в журнал не включены).

## 2026-12-22 — Админка: сверка с `functionality.md`, состояния и визуальный проход impeccable

Приведены действия над учётками (с защитой себя и других админов), поиск/фильтр/пагинация, период сводки, пустые/ошибочные/загрузочные состояния, доступность и адаптив; модуль разбит по FSD-папкам, добавлены ru/en-строки и мок-данные, устранены находки detect и контраста в обеих темах.

### `apps/client/src/entities/admin/api/admin.ts` — изменён

```diff
@@ -50,6 +50,8 @@ export function forceLogout(id: string, reason: string): Promise<void> {
   });
 }
 
+export const AUDIT_PAGE_SIZE = 20;
+
 export function getAudit(page = 1, signal?: AbortSignal): Promise<AuditLogDto[]> {
   return apiRequest<AuditLogDto[]>(`/admin/audit?page=${page}`, { signal });
 }
```

### `apps/client/src/entities/admin/model/query-keys.ts` — изменён

```diff
@@ -3,7 +3,7 @@ import type { AdminListParams, AdminStatsParams } from '@/entities/admin/api/adm
 export const adminKeys = {
   all: ['admin'] as const,
   users: (params: AdminListParams) => ['admin', 'users', params] as const,
-  audit: ['admin', 'audit'] as const,
+  audit: (page: number) => ['admin', 'audit', page] as const,
   settings: ['admin', 'settings'] as const,
   stats: (params: AdminStatsParams) => ['admin', 'stats', params] as const,
 } as const;
```

### `apps/client/src/features/admin/model/use-admin-period.ts` — изменён

```diff
@@ -16,19 +16,19 @@ function buildStatsParams(period: Period, from: string, to: string): AdminStatsP
   return { days: days as 7 | 30 | 90 };
 }
 
-function formatPeriodName(period: Period, from: string, to: string) {
-  if (period === 'custom') {
-    if (from && to) return `${from} — ${to}`;
-    return ru.admin.periodDays(7);
-  }
-  return ru.admin.periodDays(Number(period));
-}
-
 export function useAdminPeriod() {
   const [period, setPeriod] = useState<Period>('7');
   const [from, setFrom] = useState('');
   const [to, setTo] = useState('');
 
+  const custom = period === 'custom';
+  const customIncomplete = custom && (!from || !to);
+  const customOutOfOrder = custom && Boolean(from && to) && from > to;
+  const statsEnabled = !custom || (!customIncomplete && !customOutOfOrder);
+  let hint: string | null = null;
+  if (customOutOfOrder) hint = ru.admin.periodOrderError;
+  else if (customIncomplete) hint = ru.admin.periodHint;
+
   return {
     period,
     setPeriod,
@@ -36,9 +36,9 @@ export function useAdminPeriod() {
     setFrom,
     to,
     setTo,
-    customIncomplete: period === 'custom' && (!from || !to),
+    statsEnabled,
+    hint,
     statsParams: buildStatsParams(period, from, to),
-    periodName: formatPeriodName(period, from, to),
   };
 }
 
```

### `apps/client/src/features/admin/model/use-admin.ts` — изменён

```diff
@@ -1,5 +1,5 @@
 import type { AdminSettingsDto } from '@chess/shared';
-import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
+import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
 
 import {
   adminKeys,
@@ -16,19 +16,31 @@ import {
 } from '@/entities/admin';
 
 export function useAdminUsers(params: AdminListParams) {
-  return useQuery({ queryKey: adminKeys.users(params), queryFn: ({ signal }) => listAdminUsers(params, signal) });
+  return useQuery({
+    queryKey: adminKeys.users(params),
+    queryFn: ({ signal }) => listAdminUsers(params, signal),
+    placeholderData: keepPreviousData,
+  });
 }
 
-export function useAudit() {
-  return useQuery({ queryKey: adminKeys.audit, queryFn: ({ signal }) => getAudit(1, signal) });
+export function useAudit(page = 1) {
+  return useQuery({
+    queryKey: adminKeys.audit(page),
+    queryFn: ({ signal }) => getAudit(page, signal),
+    placeholderData: keepPreviousData,
+  });
 }
 
 export function useSettings() {
   return useQuery({ queryKey: adminKeys.settings, queryFn: ({ signal }) => getSettings(signal) });
 }
 
-export function useAdminStats(params: AdminStatsParams = { days: 7 }) {
-  return useQuery({ queryKey: adminKeys.stats(params), queryFn: ({ signal }) => getAdminStats(params, signal) });
+export function useAdminStats(params: AdminStatsParams = { days: 7 }, enabled = true) {
+  return useQuery({
+    queryKey: adminKeys.stats(params),
+    queryFn: ({ signal }) => getAdminStats(params, signal),
+    enabled,
+  });
 }
 
 export function useAdminActions() {
@@ -56,4 +68,5 @@ export function useAdminActions() {
   };
 }
 
+export type AdminActions = ReturnType<typeof useAdminActions>;
 export type { AdminSettingsDto };
```

### `apps/client/src/features/admin/ui/AdminAuditTab.tsx` — удалён

```diff
@@ -1,57 +0,0 @@
-import { useAudit } from '@/features/admin/model/use-admin';
-import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
-import { ru } from '@/shared/i18n';
-
-import styles from './AdminPanel.module.css';
-import { EmptyJournal, SkeletonRows, ZoneError } from './AdminStates';
-
-const AUDIT_ACTIONS: Record<string, string> = {
-  block: ru.admin.block,
-  unblock: ru.admin.unblock,
-  logout: ru.admin.logout,
-};
-
-export function AdminAuditTab({
-  active,
-  period,
-}: {
-  active: boolean;
-  period: AdminPeriodState;
-}) {
-  const audit = useAudit();
-
-  if (!active) return null;
-
-  return (
-    <div className={styles.table} id="admin-panel-audit" role="tabpanel" aria-labelledby="admin-tab-audit">
-      <div className={`${styles.headRow} ${styles.auditRow}`}>
-        <span>{ru.admin.date}</span>
-        <span>{ru.admin.actionLabel}</span>
-        <span>{ru.admin.details}</span>
-      </div>
-      {audit.isLoading && <SkeletonRows />}
-      {audit.error && (
-        <ZoneError message={ru.admin.auditError} onRetry={() => void audit.refetch()} />
-      )}
-      {audit.data?.length === 0 && (
-        <EmptyJournal
-          message={ru.admin.emptyFor(period.periodName)}
-          canExtendPeriod={period.period !== '30'}
-          onExtendPeriod={() => period.setPeriod('30')}
-        />
-      )}
-      {audit.data?.map((entry) => (
-        <div className={`${styles.row} ${styles.auditRow}`} key={entry.id}>
-          <time className={`${styles.date} tnum`}>
-            {entry.createdAt.slice(0, 16).replace('T', ' ')}
-          </time>
-          <span>{AUDIT_ACTIONS[entry.action] ?? entry.action}</span>
-          <span className={styles.details}>
-            {entry.actorId} → {entry.targetId ?? '—'}
-            {entry.reason ? ` · ${ru.admin.reason}: ${entry.reason}` : ''}
-          </span>
-        </div>
-      ))}
-    </div>
-  );
-}
```

### `apps/client/src/features/admin/ui/AdminKpiRow.tsx` — удалён

```diff
@@ -1,105 +0,0 @@
-import type { ReactNode } from 'react';
-
-import { useAdminStats } from '@/features/admin/model/use-admin';
-import type { AdminPeriodState, Period } from '@/features/admin/model/use-admin-period';
-import { ru } from '@/shared/i18n';
-
-import styles from './AdminPanel.module.css';
-import { ZoneError } from './AdminStates';
-
-function KpiCard({
-  label,
-  value,
-  isDanger,
-  loading,
-  incomplete,
-}: {
-  label: string;
-  value: number | undefined;
-  isDanger: boolean;
-  loading: boolean;
-  incomplete: boolean;
-}) {
-  let content: ReactNode = value;
-  if (loading) content = <span className={styles.skeleton} aria-hidden="true" />;
-  else if (incomplete || value === undefined) content = '—';
-
-  const danger = isDanger && (value ?? 0) > 0;
-  return (
-    <div className={styles.kpiCard}>
-      <span className={styles.kpiLabel}>{label}</span>
-      <strong className={`${styles.kpiValue}${danger ? ` ${styles.kpiValueDanger}` : ''}`}>
-        {content}
-      </strong>
-    </div>
-  );
-}
-
-export function AdminKpiRow({ period }: { period: AdminPeriodState }) {
-  const stats = useAdminStats(period.statsParams);
-
-  return (
-    <>
-      <section className={styles.kpiGrid} aria-label={ru.admin.stats}>
-        <div className={styles.kpiCard}>
-          <span className={styles.kpiLabel}>{ru.admin.period}</span>
-          <select
-            className="field__input"
-            aria-label={ru.admin.period}
-            value={period.period}
-            onChange={(event) => period.setPeriod(event.target.value as Period)}
-          >
-            <option value="7">{ru.admin.periodDays(7)}</option>
-            <option value="30">{ru.admin.periodDays(30)}</option>
-            <option value="90">{ru.admin.periodDays(90)}</option>
-            <option value="custom">{ru.admin.customPeriod}</option>
-          </select>
-          {period.period === 'custom' && (
-            <div className={styles.dates}>
-              <input
-                className="field__input"
-                type="date"
-                aria-label={ru.admin.from}
-                value={period.from}
-                onChange={(event) => period.setFrom(event.target.value)}
-              />
-              <span aria-hidden="true">—</span>
-              <input
-                className="field__input"
-                type="date"
-                aria-label={ru.admin.to}
-                value={period.to}
-                onChange={(event) => period.setTo(event.target.value)}
-              />
-            </div>
-          )}
-        </div>
-        <KpiCard
-          label={ru.admin.registrations}
-          value={stats.data?.registrations}
-          isDanger={false}
-          loading={stats.isLoading}
-          incomplete={period.customIncomplete}
-        />
-        <KpiCard
-          label={ru.profile.games}
-          value={stats.data?.games}
-          isDanger={false}
-          loading={stats.isLoading}
-          incomplete={period.customIncomplete}
-        />
-        <KpiCard
-          label={ru.admin.blocked}
-          value={stats.data?.blocked}
-          isDanger
-          loading={stats.isLoading}
-          incomplete={period.customIncomplete}
-        />
-      </section>
-      {period.customIncomplete && <p className="room-hint">{ru.admin.periodHint}</p>}
-      {stats.error && (
-        <ZoneError message={ru.admin.statsError} onRetry={() => void stats.refetch()} />
-      )}
-    </>
-  );
-}
```

### `apps/client/src/features/admin/ui/AdminPanel.module.css` — изменён

```diff
@@ -2,43 +2,127 @@
   display: flex;
   flex-direction: column;
   gap: 20px;
+  min-width: 0;
 }
 
-.kpiGrid {
-  display: grid;
-  grid-template-columns: repeat(4, minmax(0, 1fr));
-  gap: 14px;
+.srOnly {
+  position: absolute;
+  width: 1px;
+  height: 1px;
+  padding: 0;
+  margin: -1px;
+  overflow: hidden;
+  clip: rect(0, 0, 0, 0);
+  white-space: nowrap;
+  border: 0;
 }
 
-.kpiCard {
+.summary,
+.card {
   background: var(--surface);
   border: 1px solid var(--border);
-  border-radius: 12px;
-  padding: 16px;
+  border-radius: 16px;
+  min-width: 0;
+}
+
+.summary {
+  display: grid;
+  gap: 16px;
+  padding: 20px 24px;
+}
+
+.summaryHead {
   display: flex;
-  flex-direction: column;
+  flex-wrap: wrap;
+  align-items: center;
+  justify-content: space-between;
+  gap: 12px 16px;
+}
+
+.panelTitle {
+  font-size: 1.15rem;
+  font-weight: 600;
+  line-height: 1.3;
+}
+
+.panelHint {
+  font-size: 1rem;
+  color: var(--muted);
+}
+
+.periodControls {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
   gap: 8px;
 }
 
-.kpiLabel {
-  font-size: 0.82rem;
+.periodSelect {
+  width: auto;
+  min-width: 136px;
+}
+
+.dates {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 6px;
+}
+
+.dateInput {
+  width: auto;
+  min-width: 132px;
+}
+
+.periodHint {
+  font-size: 1rem;
   color: var(--muted);
 }
 
-.kpiValue {
+.metrics {
+  display: grid;
+  grid-template-columns: repeat(3, minmax(0, 1fr));
+  border-top: 1px solid var(--border);
+}
+
+.metric {
+  display: flex;
+  flex-direction: column;
+  gap: 6px;
+  min-width: 0;
+  padding: 16px 16px 0;
+}
+
+.metric:first-child {
+  padding-left: 0;
+}
+
+.metric + .metric {
+  border-left: 1px solid var(--border);
+}
+
+.metricLabel {
+  font-size: 1rem;
+  color: var(--muted);
+}
+
+.metricValue {
   font-size: 1.6rem;
+  font-weight: 700;
   line-height: 1.2;
   font-variant-numeric: tabular-nums;
 }
 
-.kpiValueDanger {
+.metricValueDanger {
   color: var(--danger);
 }
 
-.dates {
-  display: flex;
-  align-items: center;
-  gap: 6px;
+.skeletonValue {
+  display: inline-block;
+  width: 56px;
+  height: 1.2em;
+  border-radius: 6px;
+  background: var(--surface-alt);
 }
 
 .mainGrid {
@@ -49,214 +133,516 @@
 }
 
 .card {
-  background: var(--surface);
-  border: 1px solid var(--border);
-  border-radius: 12px;
-  padding: 18px;
   display: flex;
   flex-direction: column;
-  gap: 14px;
+  gap: 16px;
+  padding: 20px 24px;
+}
+
+.cardHead {
+  display: grid;
+  gap: 4px;
 }
 
 .tabs {
-  display: inline-flex;
-  gap: 6px;
-  padding: 4px;
-  background: var(--surface-alt);
-  border-radius: 10px;
-  align-self: flex-start;
+  display: flex;
+  gap: 20px;
+  margin: 0 -4px;
+  border-bottom: 1px solid var(--border);
+}
+
+.tabPanel {
+  min-width: 0;
+  display: grid;
+  gap: 16px;
 }
 
 .tab {
-  border: 0;
-  background: transparent;
+  position: relative;
+  min-height: 44px;
+  padding: 8px 4px;
+  font: inherit;
+  font-size: 1rem;
+  font-weight: 600;
   color: var(--muted);
-  padding: 6px 14px;
-  border-radius: 8px;
+  background: transparent;
+  border: 0;
+  border-radius: 0;
   cursor: pointer;
-  font-weight: 500;
+}
+
+.tab:hover {
+  color: var(--text);
 }
 
 .tabActive {
-  background: var(--surface);
   color: var(--text);
 }
 
+.tabActive::after {
+  content: '';
+  position: absolute;
+  right: 0;
+  bottom: -1px;
+  left: 0;
+  height: 2px;
+  background: var(--primary);
+}
+
 .filters {
   display: grid;
-  grid-template-columns: minmax(0, 1fr) 180px;
+  grid-template-columns: minmax(0, 1fr) 190px;
   gap: 10px;
 }
 
+.control {
+  min-height: 44px;
+}
+
 .confirmBanner {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: center;
-  gap: 10px;
-  padding: 12px;
+  display: grid;
+  gap: 12px;
+  padding: 14px 16px;
+  background: var(--accent-soft);
+  border: 1px solid var(--accent);
+  border-radius: 12px;
+}
+
+.confirmBlock {
   background: var(--danger-bg);
-  border: 1px solid var(--danger);
-  border-radius: 10px;
+  border-color: var(--danger);
+}
+
+.confirmUnblock {
+  background: var(--success-bg);
+  border-color: var(--success);
 }
 
-.confirmLabel {
+.confirmLogout {
+  background: var(--accent-soft);
+  border-color: var(--accent);
+}
+
+.confirmHead {
+  display: grid;
+  gap: 4px;
+}
+
+.confirmTitle {
+  font-size: 1.15rem;
   font-weight: 600;
-  font-size: 0.92rem;
+  line-height: 1.3;
 }
 
-.confirmInput {
-  flex: 1 1 200px;
+.confirmHint {
+  font-size: 1rem;
+  color: var(--text);
 }
 
-.table {
+.confirmReason {
+  display: grid;
+  gap: 6px;
+}
+
+.reasonInput {
+  min-height: 64px;
+  resize: vertical;
+}
+
+.reasonMeta {
   display: flex;
-  flex-direction: column;
+  flex-wrap: wrap;
+  justify-content: space-between;
+  gap: 4px 12px;
+  font-size: 1rem;
+  color: var(--text);
+}
+
+.confirmActions {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 8px;
 }
 
-.headRow,
-.row {
+.tableWrap {
   display: grid;
-  grid-template-columns: minmax(0, 1.3fr) 130px auto;
   gap: 12px;
-  align-items: center;
-  padding: 10px 8px;
-  border-bottom: 1px solid var(--border);
+  min-width: 0;
 }
 
-.headRow {
-  font-size: 0.82rem;
-  color: var(--muted);
+.table {
+  width: 100%;
+  border-collapse: collapse;
+  font-variant-numeric: tabular-nums;
+}
+
+.table th {
+  padding: 8px 10px;
+  font-size: 1rem;
   font-weight: 600;
+  color: var(--muted);
+  text-align: left;
+  border-bottom: 1px solid var(--border);
 }
 
-.auditRow {
-  grid-template-columns: 150px 120px minmax(0, 1fr);
+.table td {
+  padding: 12px 10px;
+  vertical-align: top;
+  border-bottom: 1px solid var(--border);
 }
 
-.actions {
+.table tbody tr:last-child td {
+  border-bottom: 0;
+}
+
+.table tbody tr:hover td {
+  background: var(--surface-alt);
+}
+
+.thEnd,
+.tdActions {
+  text-align: right;
+  white-space: nowrap;
+}
+
+.playerCell {
   display: flex;
-  gap: 6px;
-  justify-content: flex-end;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 8px;
 }
 
-.status {
+.username {
+  font-weight: 600;
+  overflow-wrap: anywhere;
+}
+
+.roleBadge {
   display: inline-flex;
   align-items: center;
-  width: fit-content;
   padding: 2px 8px;
+  font-size: 1rem;
+  color: var(--text);
+  background: var(--accent-soft);
+  border: 1px solid var(--border);
   border-radius: 999px;
-  font-size: 0.8rem;
-  background: var(--success-bg);
+}
+
+.statusCell {
+  display: grid;
+  gap: 4px;
+  justify-items: start;
+}
+
+.status {
+  display: inline-flex;
+  align-items: center;
+  padding: 2px 8px;
+  font-size: 1rem;
+  font-weight: 500;
   color: var(--success);
+  background: var(--success-bg);
+  border-radius: 999px;
 }
 
 .statusBlocked {
-  background: var(--danger-bg);
   color: var(--danger);
+  background: color-mix(in srgb, var(--danger) 8%, var(--surface));
 }
 
-.pager {
+.blockedReason {
+  display: -webkit-box;
+  max-width: 100%;
+  overflow: hidden;
+  font-size: 1rem;
+  color: var(--muted);
+  overflow-wrap: anywhere;
+  -webkit-box-orient: vertical;
+  -webkit-line-clamp: 2;
+}
+
+.actions {
+  display: flex;
+  flex-wrap: nowrap;
+  justify-content: flex-end;
+  gap: 6px;
+}
+
+.actions .dangerAction {
+  color: var(--danger);
+  border-color: var(--danger);
+}
+
+.protectedNote {
+  display: inline-block;
+  padding: 10px 0;
+  font-size: 1rem;
+  color: var(--muted);
+}
+
+.error {
   display: flex;
+  flex-wrap: wrap;
   align-items: center;
   justify-content: space-between;
-  padding-top: 8px;
+  gap: 10px;
+  padding: 12px;
+  font-size: 1rem;
+  color: var(--text);
+  background: var(--danger-bg);
+  border: 1px solid var(--danger);
+  border-radius: 10px;
 }
 
-.skeleton {
-  display: inline-block;
-  width: 40px;
-  height: 1em;
-  border-radius: 6px;
-  background: var(--surface-alt);
+.empty {
+  display: grid;
+  gap: 6px;
+  justify-items: start;
+  padding: 12px 0;
+}
+
+.emptyTitle {
+  font-size: 1rem;
+  font-weight: 600;
+  color: var(--text);
+}
+
+.emptyHint {
+  font-size: 1rem;
+  color: var(--muted);
 }
 
-.skeletonRow {
+.skeletonRow td {
+  padding: 14px 10px;
+}
+
+.skeletonCells {
   display: grid;
-  grid-template-columns: minmax(0, 1fr) 130px minmax(0, auto);
+  grid-template-columns: minmax(0, 1.3fr) 130px minmax(0, 1fr);
+  gap: 12px;
   align-items: center;
-  gap: 16px;
-  min-height: 48px;
-  padding: 10px 8px;
-  border-bottom: 1px solid var(--border);
 }
 
-.skeletonRow > span {
+.skeletonCells span {
   display: block;
   height: 12px;
-  border-radius: 6px;
   background: var(--surface-alt);
+  border-radius: 6px;
 }
 
-.skeletonRow > span:nth-child(2) {
+.skeletonCells span:nth-child(2) {
   width: 60%;
 }
 
-.skeletonRow > span:nth-child(3) {
+.skeletonCells span:nth-child(3) {
   width: 80%;
 }
 
-.date,
-.details {
+.pager {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  justify-content: space-between;
+  gap: 8px 12px;
+  padding-top: 4px;
+}
+
+.pagerInfo {
+  font-size: 1rem;
+  color: var(--muted);
+  font-variant-numeric: tabular-nums;
+}
+
+.pagerActions {
+  display: flex;
+  gap: 8px;
+}
+
+.dateCell {
+  font-size: 1rem;
   color: var(--muted);
-  font-size: 0.875rem;
+  white-space: nowrap;
 }
 
-.details {
-  min-width: 0;
+.auditAction {
+  font-weight: 600;
+}
+
+.auditPair {
+  display: block;
+  font-size: 1rem;
+  color: var(--muted);
   overflow-wrap: anywhere;
 }
 
-.empty,
-.error {
-  display: flex;
-  align-items: center;
-  justify-content: space-between;
+.auditReason {
+  display: block;
+  margin-top: 4px;
+  overflow-wrap: anywhere;
+}
+
+.settingsSkeleton {
+  display: grid;
   gap: 12px;
-  padding: 16px 8px;
+}
+
+.settingsSkeleton span {
+  display: block;
+  height: 44px;
+  background: var(--surface-alt);
+  border-radius: 10px;
+}
+
+.settingsForm {
+  display: grid;
+  gap: 14px;
+}
+
+.settingHint {
+  font-size: 1rem;
   color: var(--muted);
-  border-bottom: 1px solid var(--border);
 }
 
-.error {
-  color: var(--danger);
+.saveButton {
+  width: 100%;
+}
+
+:global([data-theme='light']) .saveButton {
+  color: var(--surface);
+  background: var(--success);
+  border-color: var(--success);
 }
 
 @media (max-width: 960px) {
-  .kpiGrid {
-    grid-template-columns: repeat(2, minmax(0, 1fr));
+  .mainGrid {
+    grid-template-columns: minmax(0, 1fr);
   }
+}
 
-  .mainGrid {
+@media (max-width: 640px) {
+  .summary,
+  .card {
+    padding: 16px;
+  }
+
+  .metrics {
     grid-template-columns: 1fr;
   }
-}
 
-@media (max-width: 600px) {
-  .kpiGrid,
+  .metric {
+    flex-direction: row;
+    align-items: baseline;
+    justify-content: space-between;
+    gap: 12px;
+    padding: 12px 0;
+  }
+
+  .metric:first-child {
+    padding-top: 12px;
+  }
+
+  .metric + .metric {
+    border-top: 1px solid var(--border);
+    border-left: 0;
+  }
+
+  .metricValue {
+    font-size: 1.6rem;
+  }
+
   .filters {
-    grid-template-columns: 1fr;
+    grid-template-columns: minmax(0, 1fr);
   }
 
-  .headRow,
-  .row,
-  .auditRow {
-    grid-template-columns: 1fr;
+  .table,
+  .table tbody,
+  .table tr,
+  .table td {
+    display: block;
+    width: 100%;
+  }
+
+  .table thead {
+    position: absolute;
+    width: 1px;
+    height: 1px;
+    overflow: hidden;
+    clip: rect(0, 0, 0, 0);
+  }
+
+  .table tr {
+    padding: 10px 0;
+    border-bottom: 1px solid var(--border);
+  }
+
+  .table tbody tr:last-child {
+    border-bottom: 0;
+  }
+
+  .table td {
+    display: grid;
+    grid-template-columns: 92px minmax(0, 1fr);
+    gap: 8px;
+    align-items: start;
+    padding: 4px 0;
+    border-bottom: 0;
+  }
+
+  .table td::before {
+    content: attr(data-label);
+    padding-top: 2px;
+    font-size: 1rem;
+    color: var(--muted);
+  }
+
+  .table td[colspan] {
+    display: block;
+  }
+
+  .table td[colspan]::before,
+  .skeletonRow td::before {
+    content: none;
+  }
+
+  .table tbody tr:hover td {
+    background: transparent;
+  }
+
+  .tdActions {
+    text-align: left;
+  }
+
+  .tdActions {
+    white-space: normal;
   }
 
   .actions {
+    flex-wrap: wrap;
     justify-content: flex-start;
   }
-}
 
-@media (max-width: 560px) {
-  .skeletonRow {
-    grid-template-columns: minmax(0, 1fr);
-    gap: 4px;
+  .protectedNote {
+    padding: 8px 0;
   }
 
-  .empty,
-  .error {
-    flex-wrap: wrap;
+  .dateCell {
+    white-space: normal;
+  }
+
+  .dates {
+    width: 100%;
+  }
+
+  .dateInput {
+    flex: 1 1 132px;
   }
-}
 
+  .skeletonRow td {
+    padding: 4px 0;
+  }
+
+  .skeletonCells {
+    grid-template-columns: 1fr;
+    gap: 6px;
+  }
+}
```

### `apps/client/src/features/admin/ui/AdminPanel.tsx` — изменён

```diff
@@ -1,19 +1,26 @@
-import { useState } from 'react';
+import { type KeyboardEvent,useState } from 'react';
 
 import { useSession } from '@/entities/user';
 import { useAdminActions } from '@/features/admin/model/use-admin';
 import { useAdminPeriod } from '@/features/admin/model/use-admin-period';
 import { ru } from '@/shared/i18n';
 
-import { AdminAuditTab } from './AdminAuditTab';
-import { AdminKpiRow } from './AdminKpiRow';
 import styles from './AdminPanel.module.css';
-import { AdminSettingsCard } from './AdminSettingsCard';
-import { AdminUsersTab } from './AdminUsersTab';
+import { AdminAuditTab } from './audit';
+import { AdminSettingsCard } from './settings';
+import { AdminSummary } from './summary';
+import { AdminUsersTab } from './users';
+
+type Tab = 'users' | 'audit';
+
+const TABS: Array<{ id: Tab; label: string; panelId: string }> = [
+  { id: 'users', label: ru.admin.users, panelId: 'admin-panel-users' },
+  { id: 'audit', label: ru.admin.audit, panelId: 'admin-panel-audit' },
+];
 
 export function AdminPanel() {
   const { data: user } = useSession();
-  const [tab, setTab] = useState<'users' | 'audit'>('users');
+  const [tab, setTab] = useState<Tab>('users');
   const period = useAdminPeriod();
   const actions = useAdminActions();
 
@@ -21,40 +28,51 @@ export function AdminPanel() {
     return <p className="alert alert--error">{ru.admin.forbidden}</p>;
   }
 
+  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
+    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
+    event.preventDefault();
+    const offset = event.key === 'ArrowRight' ? 1 : TABS.length - 1;
+    const next = TABS[(index + offset) % TABS.length];
+    setTab(next.id);
+    document.getElementById(`admin-tab-${next.id}`)?.focus();
+  };
+
   return (
     <div className={styles.root}>
-      <AdminKpiRow period={period} />
+      <AdminSummary period={period} />
       <div className={styles.mainGrid}>
-        <section className={styles.card}>
-          <div className={styles.tabs} role="tablist" aria-label={ru.admin.journal}>
-            <button
-              className={`${styles.tab}${tab === 'users' ? ` ${styles.tabActive}` : ''}`}
-              id="admin-tab-users"
-              type="button"
-              role="tab"
-              aria-selected={tab === 'users'}
-              aria-controls="admin-panel-users"
-              onClick={() => setTab('users')}
-            >
-              {ru.admin.users}
-            </button>
-            <button
-              className={`${styles.tab}${tab === 'audit' ? ` ${styles.tabActive}` : ''}`}
-              id="admin-tab-audit"
-              type="button"
-              role="tab"
-              aria-selected={tab === 'audit'}
-              aria-controls="admin-panel-audit"
-              onClick={() => setTab('audit')}
-            >
-              {ru.admin.audit}
-            </button>
+        <section className={styles.card} aria-label={tab === 'users' ? ru.admin.users : ru.admin.audit}>
+          <div className={styles.tabs} role="tablist" aria-label={ru.admin.tabsLabel}>
+            {TABS.map((item, index) => (
+              <button
+                key={item.id}
+                id={`admin-tab-${item.id}`}
+                className={`${styles.tab}${tab === item.id ? ` ${styles.tabActive}` : ''}`}
+                type="button"
+                role="tab"
+                aria-selected={tab === item.id}
+                aria-controls={item.panelId}
+                tabIndex={tab === item.id ? 0 : -1}
+                onClick={() => setTab(item.id)}
+                onKeyDown={(event) => onTabKeyDown(event, index)}
+              >
+                {item.label}
+              </button>
+            ))}
+          </div>
+          <div
+            className={styles.tabPanel}
+            id={`admin-panel-${tab}`}
+            role="tabpanel"
+            aria-labelledby={`admin-tab-${tab}`}
+          >
+            {tab === 'users' ? (
+              <AdminUsersTab actions={actions} currentUserId={user.id} />
+            ) : (
+              <AdminAuditTab />
+            )}
           </div>
-
-          <AdminUsersTab active={tab === 'users'} period={period} actions={actions} />
-          <AdminAuditTab active={tab === 'audit'} period={period} />
         </section>
-
         <AdminSettingsCard actions={actions} />
       </div>
     </div>
```

### `apps/client/src/features/admin/ui/AdminSettingsCard.tsx` — удалён

```diff
@@ -1,72 +0,0 @@
-import { useEffect } from 'react';
-import { useForm } from 'react-hook-form';
-
-import { useAdminActions, useSettings } from '@/features/admin/model/use-admin';
-import { ru } from '@/shared/i18n';
-
-import styles from './AdminPanel.module.css';
-import { ZoneError } from './AdminStates';
-
-type SettingsForm = {
-  maxObservers: number;
-  roomTtlMinutes: number;
-  notificationRetentionDays: number;
-  mailDailyLimit: number;
-};
-
-export function AdminSettingsCard({
-  actions,
-}: {
-  actions: ReturnType<typeof useAdminActions>;
-}) {
-  const settings = useSettings();
-  const { register, handleSubmit, reset } = useForm<SettingsForm>();
-
-  useEffect(() => {
-    if (settings.data) reset(settings.data);
-  }, [settings.data, reset]);
-
-  const saveSettings = handleSubmit((values) => actions.settings.mutate(values));
-
-  return (
-    <section className={styles.card}>
-      <h2 className="panel__title">{ru.admin.settings}</h2>
-      {settings.isLoading && (
-        <div className={styles.skeletonRow} aria-hidden="true">
-          <span />
-          <span />
-          <span />
-        </div>
-      )}
-      {settings.error && (
-        <ZoneError message={ru.admin.settingsLoadError} onRetry={() => void settings.refetch()} />
-      )}
-      {settings.data && (
-        <form className="form" onSubmit={saveSettings}>
-          {(
-            [
-              'maxObservers',
-              'roomTtlMinutes',
-              'notificationRetentionDays',
-              'mailDailyLimit',
-            ] as const
-          ).map((key) => (
-            <label className="field" key={key}>
-              <span className="field__label">{ru.admin.settingKeys[key]}</span>
-              <input className="field__input" type="number" {...register(key, { valueAsNumber: true })} />
-            </label>
-          ))}
-          <button className="button" type="submit" disabled={actions.settings.isPending}>
-            {ru.profile.save}
-          </button>
-        </form>
-      )}
-      {actions.settings.isSuccess && (
-        <p className="alert alert--success">{ru.profile.saved}</p>
-      )}
-      {actions.settings.error && (
-        <ZoneError message={ru.admin.settingsError} onRetry={() => void saveSettings()} />
-      )}
-    </section>
-  );
-}
```

### `apps/client/src/features/admin/ui/AdminStates.tsx` — удалён

```diff
@@ -1,53 +0,0 @@
-import { ru } from '@/shared/i18n';
-
-import styles from './AdminPanel.module.css';
-
-export function ZoneError({ message, onRetry }: { message: string; onRetry: () => void }) {
-  return (
-    <div className={styles.error} role="alert">
-      <span>{message}</span>
-      <button className="button button--ghost button--small" type="button" onClick={onRetry}>
-        {ru.admin.retry}
-      </button>
-    </div>
-  );
-}
-
-export function SkeletonRows() {
-  return (
-    <>
-      {[0, 1, 2].map((row) => (
-        <div className={styles.skeletonRow} aria-hidden="true" key={row}>
-          <span />
-          <span />
-          <span />
-        </div>
-      ))}
-    </>
-  );
-}
-
-export function EmptyJournal({
-  message,
-  canExtendPeriod,
-  onExtendPeriod,
-}: {
-  message: string;
-  canExtendPeriod: boolean;
-  onExtendPeriod: () => void;
-}) {
-  return (
-    <div className={styles.empty}>
-      <p>{message}</p>
-      {canExtendPeriod && (
-        <button
-          className="button button--ghost button--small"
-          type="button"
-          onClick={onExtendPeriod}
-        >
-          {ru.admin.periodDays(30)}
-        </button>
-      )}
-    </div>
-  );
-}
```

### `apps/client/src/features/admin/ui/AdminUsersTab.tsx` — удалён

```diff
@@ -1,101 +0,0 @@
-import { useState } from 'react';
-
-import { useAdminActions, useAdminUsers } from '@/features/admin/model/use-admin';
-import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
-import { ru } from '@/shared/i18n';
-
-import styles from './AdminPanel.module.css';
-import { ConfirmBanner, type Pending } from './ConfirmBanner';
-import { UsersTable } from './UsersTable';
-
-type Actions = ReturnType<typeof useAdminActions>;
-
-export function AdminUsersTab({
-  active,
-  period,
-  actions,
-}: {
-  active: boolean;
-  period: AdminPeriodState;
-  actions: Actions;
-}) {
-  const [reason, setReason] = useState('');
-  const [page, setPage] = useState(1);
-  const [query, setQuery] = useState('');
-  const [blockedFilter, setBlockedFilter] = useState<'all' | 'active' | 'blocked'>('all');
-  const [confirm, setConfirm] = useState<Pending | null>(null);
-
-  const users = useAdminUsers({
-    page,
-    query: query.trim() || undefined,
-    blocked: blockedFilter === 'all' ? undefined : blockedFilter === 'blocked',
-  });
-
-  const needsReason = confirm?.action === 'block' || confirm?.action === 'unblock';
-  const actionPending =
-    actions.block.isPending || actions.unblock.isPending || actions.logout.isPending;
-  const actionError = actions.block.error || actions.unblock.error || actions.logout.error;
-
-  const runAction = (target: Pending) => {
-    const input = { id: target.id, reason: target.action === 'logout' ? '' : reason.trim() };
-    const done = { onSuccess: () => setConfirm(null) };
-    if (target.action === 'block') actions.block.mutate(input, done);
-    else if (target.action === 'unblock') actions.unblock.mutate(input, done);
-    else actions.logout.mutate(input, done);
-  };
-
-  return (
-    <>
-      {active && (
-        <div className={styles.filters}>
-          <input
-            className="field__input"
-            type="search"
-            aria-label={ru.admin.player}
-            placeholder={ru.admin.player}
-            value={query}
-            onChange={(event) => {
-              setQuery(event.target.value);
-              setPage(1);
-            }}
-          />
-          <select
-            className="field__input"
-            aria-label={ru.admin.status}
-            value={blockedFilter}
-            onChange={(event) => {
-              setBlockedFilter(event.target.value as 'all' | 'active' | 'blocked');
-              setPage(1);
-            }}
-          >
-            <option value="all">{ru.admin.status}: —</option>
-            <option value="active">{ru.admin.active}</option>
-            <option value="blocked">{ru.admin.blocked}</option>
-          </select>
-        </div>
-      )}
-      {confirm && (
-        <ConfirmBanner
-          confirm={confirm}
-          reason={reason}
-          setReason={setReason}
-          needsReason={needsReason}
-          pending={actionPending}
-          error={Boolean(actionError)}
-          onRun={() => runAction(confirm)}
-          onCancel={() => setConfirm(null)}
-        />
-      )}
-      {active && (
-        <UsersTable
-          users={users}
-          page={page}
-          setPage={setPage}
-          onConfirm={setConfirm}
-          onClearConfirm={() => setConfirm(null)}
-          period={period}
-        />
-      )}
-    </>
-  );
-}
```

### `apps/client/src/features/admin/ui/ConfirmBanner.tsx` — удалён

```diff
@@ -1,80 +0,0 @@
-import { ru } from '@/shared/i18n';
-
-import styles from './AdminPanel.module.css';
-
-export type PendingAction = 'block' | 'unblock' | 'logout';
-export type Pending = { id: string; username: string; action: PendingAction };
-
-const AUDIT_ACTIONS: Record<string, string> = {
-  block: ru.admin.block,
-  unblock: ru.admin.unblock,
-  logout: ru.admin.logout,
-};
-
-export function ConfirmBanner({
-  confirm,
-  reason,
-  setReason,
-  needsReason,
-  pending,
-  error,
-  onRun,
-  onCancel,
-}: {
-  confirm: Pending;
-  reason: string;
-  setReason: (value: string) => void;
-  needsReason: boolean;
-  pending: boolean;
-  error: boolean;
-  onRun: () => void;
-  onCancel: () => void;
-}) {
-  return (
-    <div className={styles.confirmBanner}>
-      <span className={styles.confirmLabel}>
-        {error ? (
-          <span>
-            {ru.admin.actionError}{' '}
-            <button
-              className="button button--ghost button--small"
-              type="button"
-              disabled={pending}
-              onClick={onRun}
-            >
-              {ru.admin.retry}
-            </button>
-          </span>
-        ) : (
-          `${AUDIT_ACTIONS[confirm.action]}: ${confirm.username}`
-        )}
-      </span>
-      {needsReason && (
-        <input
-          className={`field__input ${styles.confirmInput}`}
-          aria-label={ru.admin.reason}
-          placeholder={ru.admin.reason}
-          value={reason}
-          onChange={(event) => setReason(event.target.value)}
-          maxLength={500}
-        />
-      )}
-      <button
-        className="button button--danger button--small"
-        type="button"
-        disabled={pending || (needsReason && !reason.trim())}
-        onClick={onRun}
-      >
-        {ru.game.confirm}
-      </button>
-      <button
-        className="button button--ghost button--small"
-        type="button"
-        disabled={pending}
-        onClick={onCancel}
-      >
-        {ru.friends.cancel}
-      </button>
-    </div>
-  );
-}
```

### `apps/client/src/features/admin/ui/UsersTable.tsx` — удалён

```diff
@@ -1,105 +0,0 @@
-import type { Dispatch, SetStateAction } from 'react';
-
-import { useAdminUsers } from '@/features/admin/model/use-admin';
-import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
-import { ru } from '@/shared/i18n';
-
-import styles from './AdminPanel.module.css';
-import { EmptyJournal, SkeletonRows, ZoneError } from './AdminStates';
-import type { Pending } from './ConfirmBanner';
-
-type UsersQuery = ReturnType<typeof useAdminUsers>;
-
-export function UsersTable({
-  users,
-  page,
-  setPage,
-  onConfirm,
-  onClearConfirm,
-  period,
-}: {
-  users: UsersQuery;
-  page: number;
-  setPage: Dispatch<SetStateAction<number>>;
-  onConfirm: (pending: Pending) => void;
-  onClearConfirm: () => void;
-  period: AdminPeriodState;
-}) {
-  return (
-    <div className={styles.table} id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users">
-      <div className={styles.headRow}>
-        <span>{ru.admin.player}</span>
-        <span>{ru.admin.status}</span>
-        <span>{ru.admin.actionLabel}</span>
-      </div>
-      {users.isLoading && <SkeletonRows />}
-      {users.error && (
-        <ZoneError message={ru.admin.usersError} onRetry={() => void users.refetch()} />
-      )}
-      {users.data?.items.length === 0 && (
-        <EmptyJournal
-          message={ru.admin.emptyFor(period.periodName)}
-          canExtendPeriod={period.period !== '30'}
-          onExtendPeriod={() => period.setPeriod('30')}
-        />
-      )}
-      {users.data?.items.map((item) => (
-        <div className={styles.row} key={item.id}>
-          <span>{item.username}</span>
-          <span className={`${styles.status}${item.active ? '' : ` ${styles.statusBlocked}`}`}>
-            {item.active ? ru.admin.active : ru.admin.blocked}
-          </span>
-          <span className={styles.actions}>
-            <button
-              className="button button--ghost button--small"
-              type="button"
-              onClick={() =>
-                onConfirm({
-                  id: item.id,
-                  username: item.username,
-                  action: item.active ? 'block' : 'unblock',
-                })
-              }
-            >
-              {item.active ? ru.admin.block : ru.admin.unblock}
-            </button>
-            <button
-              className="button button--ghost button--small"
-              type="button"
-              onClick={() => onConfirm({ id: item.id, username: item.username, action: 'logout' })}
-            >
-              {ru.admin.logout}
-            </button>
-          </span>
-        </div>
-      ))}
-      <div className={styles.pager}>
-        <button
-          className="button button--ghost button--small"
-          type="button"
-          disabled={page <= 1}
-          onClick={() => {
-            setPage((value) => value - 1);
-            onClearConfirm();
-          }}
-        >
-          {ru.history.prev}
-        </button>
-        <span className="tnum">
-          {page} / {users.data?.pages ?? page} · {users.data?.total ?? 0}
-        </span>
-        <button
-          className="button button--ghost button--small"
-          type="button"
-          disabled={!users.data || page >= users.data.pages}
-          onClick={() => {
-            setPage((value) => value + 1);
-            onClearConfirm();
-          }}
-        >
-          {ru.history.next}
-        </button>
-      </div>
-    </div>
-  );
-}
```

### `apps/client/src/pages/admin/ui/AdminPage.tsx` — изменён

```diff
@@ -1,8 +1,15 @@
 import { AdminPanel } from '@/features/admin';
+import { ru } from '@/shared/i18n';
 
 export function AdminPage() {
   return (
     <div className="page page--wide">
+      <header className="hub-heading">
+        <div>
+          <h1 className="page-title">{ru.admin.title}</h1>
+          <p className="room-hint">{ru.admin.subtitle}</p>
+        </div>
+      </header>
       <AdminPanel />
     </div>
   );
```

### `apps/client/src/shared/api/mock.ts` — изменён

```diff
@@ -1,4 +1,13 @@
-import type { AuthResponseDto, GameStateDto, RoomDto } from '@chess/shared';
+import type {
+  AdminSettingsDto,
+  AdminStatsDto,
+  AdminUserDto,
+  AdminUserPageDto,
+  AuditLogDto,
+  AuthResponseDto,
+  GameStateDto,
+  RoomDto,
+} from '@chess/shared';
 
 const MOCK_USER = {
   id: 'mock-user-1',
@@ -57,6 +66,101 @@ export const MOCK_GAME_STATE: GameStateDto = {
   serverTime: new Date().toISOString(),
 };
 
+const MOCK_ADMIN_USERS: AdminUserDto[] = [
+  { id: MOCK_USER.id, username: MOCK_USER.username, role: 'admin', active: true },
+  { id: 'mock-user-2', username: 'Anna_K', role: 'player', active: true },
+  {
+    id: 'mock-user-3',
+    username: 'ChessMaster',
+    role: 'player',
+    active: false,
+    blockedReason: 'Нарушение правил чата: спам приглашениями.',
+  },
+  { id: 'mock-user-4', username: 'PawnStorm', role: 'player', active: true },
+  {
+    id: 'mock-user-5',
+    username: 'rook_and_roll',
+    role: 'player',
+    active: false,
+    blockedReason: 'Многократные оскорбления соперников во время партии.',
+  },
+  { id: 'mock-user-6', username: 'club_admin', role: 'admin', active: true },
+];
+
+const MOCK_ADMIN_AUDIT: AuditLogDto[] = [
+  {
+    id: 'audit-1',
+    actorId: MOCK_USER.id,
+    action: 'block',
+    targetId: 'mock-user-3',
+    reason: 'Нарушение правил чата: спам приглашениями.',
+    createdAt: '2026-12-20T18:24:00.000Z',
+  },
+  {
+    id: 'audit-2',
+    actorId: MOCK_USER.id,
+    action: 'logout',
+    targetId: 'mock-user-4',
+    createdAt: '2026-12-20T15:02:00.000Z',
+  },
+  {
+    id: 'audit-3',
+    actorId: MOCK_USER.id,
+    action: 'block',
+    targetId: 'mock-user-5',
+    reason: 'Многократные оскорбления соперников во время партии.',
+    createdAt: '2026-12-19T21:40:00.000Z',
+  },
+  {
+    id: 'audit-4',
+    actorId: MOCK_USER.id,
+    action: 'unblock',
+    targetId: 'mock-user-2',
+    reason: 'Проверка завершена, нарушений нет.',
+    createdAt: '2026-12-18T10:15:00.000Z',
+  },
+];
+
+const MOCK_ADMIN_SETTINGS: AdminSettingsDto = {
+  maxObservers: 20,
+  roomTtlMinutes: 30,
+  notificationRetentionDays: 30,
+  mailDailyLimit: 300,
+};
+
+const MOCK_ADMIN_STATS: AdminStatsDto = { registrations: 48, games: 132, blocked: 2 };
+
+function mockAdminUsers(path: string): AdminUserPageDto {
+  const queryString = path.includes('?') ? path.slice(path.indexOf('?') + 1) : '';
+  const params = new URLSearchParams(queryString);
+  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
+  const search = (params.get('query') ?? '').trim().toLowerCase();
+  const blocked = params.get('blocked');
+  const filtered = MOCK_ADMIN_USERS.filter((item) => {
+    if (search && !item.username.toLowerCase().includes(search)) return false;
+    if (blocked === 'true' && item.active) return false;
+    if (blocked === 'false' && !item.active) return false;
+    return true;
+  });
+  const limit = 20;
+  const start = (page - 1) * limit;
+  return {
+    items: filtered.slice(start, start + limit),
+    total: filtered.length,
+    page,
+    pages: Math.max(1, Math.ceil(filtered.length / limit)),
+  };
+}
+
+function mockAdminAudit(path: string): AuditLogDto[] {
+  const queryString = path.includes('?') ? path.slice(path.indexOf('?') + 1) : '';
+  const params = new URLSearchParams(queryString);
+  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
+  const limit = 20;
+  const start = (page - 1) * limit;
+  return MOCK_ADMIN_AUDIT.slice(start, start + limit);
+}
+
 export function mockRefresh(): AuthResponseDto {
   return { accessToken: 'mock-access-token', user: MOCK_USER };
 }
@@ -113,13 +217,9 @@ export function mockRequest<T>(path: string): T {
     return [] as T;
   }
   if (path.startsWith('/friends')) return { friends: [] } as T;
-  if (path.startsWith('/admin/users')) return { items: [], total: 0, page: 1, limit: 20 } as T;
-  if (path.startsWith('/admin/audit')) return [] as T;
-  if (path.startsWith('/admin/settings')) {
-    return { registrationEnabled: true, maintenanceMode: false } as T;
-  }
-  if (path.startsWith('/admin/stats')) {
-    return { totalUsers: 42, activeGames: 3, gamesPlayed: 128, series: [] } as T;
-  }
+  if (path.startsWith('/admin/users')) return mockAdminUsers(path) as T;
+  if (path.startsWith('/admin/audit')) return mockAdminAudit(path) as T;
+  if (path.startsWith('/admin/settings')) return MOCK_ADMIN_SETTINGS as T;
+  if (path.startsWith('/admin/stats')) return MOCK_ADMIN_STATS as T;
   return {} as T;
 }
```

### `apps/client/src/shared/i18n/locales/en.ts` — изменён

```diff
@@ -339,47 +339,76 @@ export const en = {
   },
   admin: {
     title: 'Administration',
+    subtitle: 'Accounts, audit log and system settings',
     forbidden: 'Administrator role required',
+    summary: 'Summary for the period',
     users: 'Users',
-    reason: 'Reason',
+    audit: 'Audit log',
+    tabsLabel: 'Administration sections',
+    player: 'Player',
+    status: 'Status',
+    actionLabel: 'Action',
+    date: 'Date',
+    details: 'Details',
+    searchPlaceholder: 'Search by username',
+    statusAll: 'All statuses',
     active: 'Active',
     blocked: 'Blocked',
+    blockedCount: 'Blocked',
     block: 'Block',
     unblock: 'Unblock',
     logout: 'Revoke sessions',
+    reason: 'Reason',
+    reasonHint: 'A reason is required and will be written to the audit log',
+    reasonCounter: (length: number) => `${length} / 500`,
+    confirmBlock: (username: string) => `Block player ${username}?`,
+    confirmUnblock: (username: string) => `Unblock player ${username}?`,
+    confirmLogout: (username: string) => `Revoke sessions for ${username}?`,
+    hintBlock: 'Sessions end, active games and rooms close, the profile is hidden.',
+    hintUnblock: 'The player can sign in and play again.',
+    hintLogout: 'Sessions end; the block status stays unchanged.',
+    protectedAccount: 'Actions are unavailable for administrators and your own account',
+    protectedShort: 'Unavailable',
     settings: 'System settings',
+    settingsHint: 'Apply to new operations within 60 seconds',
     settingKeys: {
       maxObservers: 'Max observers',
       roomTtlMinutes: 'Room TTL, min',
       notificationRetentionDays: 'Notification retention, days',
       mailDailyLimit: 'Mails per day',
     },
-    stats: 'Statistics',
+    settingHints: {
+      maxObservers: '0 to 50',
+      roomTtlMinutes: '5 to 240 minutes',
+      notificationRetentionDays: '30 to 365 days',
+      mailDailyLimit: '10 to 1000 emails',
+    },
+    settingInvalid: (min: number, max: number) => `Enter an integer from ${min} to ${max}`,
+    saving: 'Saving…',
     registrations: 'Registrations',
-    audit: 'Audit log',
     period: 'Period',
     periodDays: (days: number) => `${days} days`,
     customPeriod: 'Custom',
     from: 'From',
     to: 'To',
-    empty: 'No records',
-    periodHint: 'Provide both dates or choose a preset period',
-    reasonHint: 'A reason is required and will be written to the audit log',
-    journal: 'Journal',
-    player: 'Player',
-    status: 'Status',
-    actionLabel: 'Action',
-    date: 'Date',
-    details: 'Details',
-    confirmHint: 'Choose an action in the journal',
+    periodHint: 'Provide both dates to see the summary for a custom period',
+    periodOrderError: 'The start date must be before the end date',
+    usersEmpty: 'No accounts found',
+    usersEmptyFiltered: 'Nothing matches the selected filters',
+    resetFilters: 'Reset filters',
+    auditEmpty: 'The audit log is empty',
+    auditEmptyHint: 'Blocks, unblocks and forced logouts will appear here.',
+    pageOf: (page: number, pages: number) => `Page ${page} of ${pages}`,
+    pageNumber: (page: number) => `Page ${page}`,
+    totalUsers: (total: number) => `Accounts: ${total}`,
     retry: 'Retry',
-    emptyFor: (period: string) => `No records for ${period}`,
     statsError: 'Could not load the summary',
     usersError: 'Could not load users',
     auditError: 'Could not load the action log',
     settingsLoadError: 'Could not load settings',
     settingsError: 'Could not save settings',
     actionError: 'Action failed',
+    actionDone: 'Action completed',
   },
   notifications: {
     title: 'Notifications',
```

### `apps/client/src/shared/i18n/locales/ru.ts` — изменён

```diff
@@ -337,47 +337,76 @@ export const ru = {
   },
   admin: {
     title: 'Администрирование',
+    subtitle: 'Учётные записи, журнал аудита и системные настройки',
     forbidden: 'Раздел доступен только администратору',
+    summary: 'Сводка за период',
     users: 'Учётные записи',
-    reason: 'Причина',
+    audit: 'Журнал аудита',
+    tabsLabel: 'Разделы администрирования',
+    player: 'Игрок',
+    status: 'Статус',
+    actionLabel: 'Действие',
+    date: 'Дата',
+    details: 'Подробности',
+    searchPlaceholder: 'Поиск по имени',
+    statusAll: 'Все статусы',
     active: 'Активна',
     blocked: 'Заблокирована',
+    blockedCount: 'Заблокировано',
     block: 'Заблокировать',
     unblock: 'Разблокировать',
     logout: 'Завершить сессии',
+    reason: 'Причина',
+    reasonHint: 'Причина обязательна и попадёт в журнал аудита',
+    reasonCounter: (length: number) => `${length} / 500`,
+    confirmBlock: (username: string) => `Заблокировать игрока ${username}?`,
+    confirmUnblock: (username: string) => `Разблокировать игрока ${username}?`,
+    confirmLogout: (username: string) => `Завершить сессии игрока ${username}?`,
+    hintBlock: 'Сессии завершатся, активные партии и комнаты закроются, профиль скроется.',
+    hintUnblock: 'Игрок снова сможет входить в учётную запись и играть.',
+    hintLogout: 'Сессии завершатся, блокировка не изменится.',
+    protectedAccount: 'Для администраторов и собственной учётной записи действия недоступны',
+    protectedShort: 'Недоступно',
     settings: 'Системные настройки',
+    settingsHint: 'Применяются к новым операциям в течение 60 секунд',
     settingKeys: {
       maxObservers: 'Максимум наблюдателей',
       roomTtlMinutes: 'Срок комнаты, мин',
       notificationRetentionDays: 'Хранение уведомлений, сут',
       mailDailyLimit: 'Писем в сутки',
     },
-    stats: 'Статистика',
+    settingHints: {
+      maxObservers: 'От 0 до 50',
+      roomTtlMinutes: 'От 5 до 240 минут',
+      notificationRetentionDays: 'От 30 до 365 суток',
+      mailDailyLimit: 'От 10 до 1000 писем',
+    },
+    settingInvalid: (min: number, max: number) => `Введите целое число от ${min} до ${max}`,
+    saving: 'Сохранение…',
     registrations: 'Регистраций',
-    audit: 'Журнал аудита',
     period: 'Период',
     periodDays: (days: number) => `${days} дней`,
     customPeriod: 'Произвольный',
     from: 'С',
     to: 'По',
-    empty: 'Записей нет',
-    periodHint: 'Укажите обе даты или выберите готовый период',
-    reasonHint: 'Причина обязательна и попадёт в журнал аудита',
-    journal: 'Журнал',
-    player: 'Игрок',
-    status: 'Статус',
-    actionLabel: 'Действие',
-    date: 'Дата',
-    details: 'Подробности',
-    confirmHint: 'Выберите действие в журнале',
+    periodHint: 'Укажите обе даты, чтобы увидеть сводку за произвольный период',
+    periodOrderError: 'Дата начала должна быть раньше даты окончания',
+    usersEmpty: 'Учётные записи не найдены',
+    usersEmptyFiltered: 'По выбранным фильтрам ничего не найдено',
+    resetFilters: 'Сбросить фильтры',
+    auditEmpty: 'Журнал пока пуст',
+    auditEmptyHint: 'Здесь появятся блокировки, разблокировки и принудительные выходы.',
+    pageOf: (page: number, pages: number) => `Страница ${page} из ${pages}`,
+    pageNumber: (page: number) => `Страница ${page}`,
+    totalUsers: (total: number) => `Всего учёток: ${total}`,
     retry: 'Повторить',
-    emptyFor: (period: string) => `Нет записей за ${period}`,
     statsError: 'Не удалось загрузить сводку',
     usersError: 'Не удалось загрузить учётные записи',
     auditError: 'Не удалось загрузить журнал действий',
     settingsLoadError: 'Не удалось загрузить настройки',
     settingsError: 'Не удалось сохранить настройки',
     actionError: 'Действие не выполнено',
+    actionDone: 'Действие выполнено',
   },
   notifications: {
     title: 'Уведомления',
```

### `apps/client/src/features/admin/model/labels.ts` — новый файл

```diff
@@ -0,0 +1,22 @@
+import { ru } from '@/shared/i18n';
+
+import type { PendingAction } from './types';
+
+export function adminActionLabel(action: string): string {
+  if (action === 'block') return ru.admin.block;
+  if (action === 'unblock') return ru.admin.unblock;
+  if (action === 'logout') return ru.admin.logout;
+  return action;
+}
+
+export function adminConfirmTitle(action: PendingAction, username: string): string {
+  if (action === 'block') return ru.admin.confirmBlock(username);
+  if (action === 'unblock') return ru.admin.confirmUnblock(username);
+  return ru.admin.confirmLogout(username);
+}
+
+export function adminActionHint(action: PendingAction): string {
+  if (action === 'block') return ru.admin.hintBlock;
+  if (action === 'unblock') return ru.admin.hintUnblock;
+  return ru.admin.hintLogout;
+}
```

### `apps/client/src/features/admin/model/types.ts` — новый файл

```diff
@@ -0,0 +1,7 @@
+export type PendingAction = 'block' | 'unblock' | 'logout';
+
+export type Pending = {
+  id: string;
+  username: string;
+  action: PendingAction;
+};
```

### `apps/client/src/features/admin/ui/audit/AdminAuditTab.tsx` — новый файл

```diff
@@ -0,0 +1,105 @@
+import { useState } from 'react';
+
+import { AUDIT_PAGE_SIZE } from '@/entities/admin';
+import { adminActionLabel } from '@/features/admin/model/labels';
+import { useAudit } from '@/features/admin/model/use-admin';
+import styles from '@/features/admin/ui/AdminPanel.module.css';
+import { EmptyState, SkeletonRows, ZoneError } from '@/features/admin/ui/shared';
+import { getLocale, ru } from '@/shared/i18n';
+
+function formatDateTime(value: string, locale: string): string {
+  const date = new Date(value);
+  if (Number.isNaN(date.getTime())) return value;
+  return new Intl.DateTimeFormat(locale, {
+    day: '2-digit',
+    month: '2-digit',
+    year: 'numeric',
+    hour: '2-digit',
+    minute: '2-digit',
+  }).format(date);
+}
+
+export function AdminAuditTab() {
+  const [page, setPage] = useState(1);
+  const audit = useAudit(page);
+  const locale = getLocale();
+  const entries = audit.data ?? [];
+  const hasNext = entries.length >= AUDIT_PAGE_SIZE;
+
+  return (
+    <div className={styles.tableWrap}>
+      <table className={styles.table}>
+        <caption className={styles.srOnly}>{ru.admin.audit}</caption>
+        <thead>
+          <tr>
+            <th scope="col">{ru.admin.date}</th>
+            <th scope="col">{ru.admin.actionLabel}</th>
+            <th scope="col">{ru.admin.details}</th>
+          </tr>
+        </thead>
+        <tbody>
+          {audit.isLoading && <SkeletonRows />}
+          {audit.error ? (
+            <tr>
+              <td colSpan={3}>
+                <ZoneError message={ru.admin.auditError} onRetry={() => void audit.refetch()} />
+              </td>
+            </tr>
+          ) : null}
+          {!audit.isLoading && !audit.error && entries.length === 0 && (
+            <tr>
+              <td colSpan={3}>
+                <EmptyState title={ru.admin.auditEmpty} hint={ru.admin.auditEmptyHint} />
+              </td>
+            </tr>
+          )}
+          {entries.map((entry) => (
+            <tr key={entry.id}>
+              <td data-label={ru.admin.date} className={styles.dateCell}>
+                <time dateTime={entry.createdAt} className="tnum">
+                  {formatDateTime(entry.createdAt, locale)}
+                </time>
+              </td>
+              <td data-label={ru.admin.actionLabel}>
+                <span className={styles.auditAction}>{adminActionLabel(entry.action)}</span>
+              </td>
+              <td data-label={ru.admin.details}>
+                <span className={styles.auditPair}>
+                  {entry.actorId} → {entry.targetId ?? '—'}
+                </span>
+                {entry.reason && (
+                  <span className={styles.auditReason}>
+                    {ru.admin.reason}: {entry.reason}
+                  </span>
+                )}
+              </td>
+            </tr>
+          ))}
+        </tbody>
+      </table>
+      {audit.data && (page > 1 || hasNext) && (
+        <div className={styles.pager}>
+          <span className={styles.pagerInfo}>{ru.admin.pageNumber(page)}</span>
+          <div className={styles.pagerActions}>
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              disabled={page <= 1}
+              onClick={() => setPage((value) => value - 1)}
+            >
+              {ru.history.prev}
+            </button>
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              disabled={!hasNext}
+              onClick={() => setPage((value) => value + 1)}
+            >
+              {ru.history.next}
+            </button>
+          </div>
+        </div>
+      )}
+    </div>
+  );
+}
```

### `apps/client/src/features/admin/ui/audit/index.ts` — новый файл

```diff
@@ -0,0 +1 @@
+export * from './AdminAuditTab';
```

### `apps/client/src/features/admin/ui/settings/AdminSettingsCard.tsx` — новый файл

```diff
@@ -0,0 +1,123 @@
+import { useEffect } from 'react';
+import { useForm } from 'react-hook-form';
+
+import type { AdminActions } from '@/features/admin/model/use-admin';
+import { useSettings } from '@/features/admin/model/use-admin';
+import styles from '@/features/admin/ui/AdminPanel.module.css';
+import { ZoneError } from '@/features/admin/ui/shared';
+import { ru } from '@/shared/i18n';
+
+type SettingsForm = {
+  maxObservers: number;
+  roomTtlMinutes: number;
+  notificationRetentionDays: number;
+  mailDailyLimit: number;
+};
+
+const SETTING_KEYS = [
+  'maxObservers',
+  'roomTtlMinutes',
+  'notificationRetentionDays',
+  'mailDailyLimit',
+] as const;
+
+const SETTING_LIMITS: Record<keyof SettingsForm, [number, number]> = {
+  maxObservers: [0, 50],
+  roomTtlMinutes: [5, 240],
+  notificationRetentionDays: [30, 365],
+  mailDailyLimit: [10, 1000],
+};
+
+export function AdminSettingsCard({ actions }: { actions: AdminActions }) {
+  const settings = useSettings();
+  const {
+    register,
+    handleSubmit,
+    reset,
+    formState: { errors, isDirty },
+  } = useForm<SettingsForm>();
+
+  useEffect(() => {
+    if (settings.data) reset(settings.data);
+  }, [settings.data, reset]);
+
+  const saveSettings = handleSubmit((values) => actions.settings.mutate(values));
+
+  return (
+    <section className={styles.card} aria-labelledby="admin-settings-title">
+      <div className={styles.cardHead}>
+        <h2 className={styles.panelTitle} id="admin-settings-title">
+          {ru.admin.settings}
+        </h2>
+        <p className={styles.panelHint}>{ru.admin.settingsHint}</p>
+      </div>
+      {settings.isLoading && (
+        <div className={styles.settingsSkeleton} aria-hidden="true">
+          <span />
+          <span />
+          <span />
+          <span />
+        </div>
+      )}
+      {settings.error && (
+        <ZoneError message={ru.admin.settingsLoadError} onRetry={() => void settings.refetch()} />
+      )}
+      {settings.data && (
+        <form className={styles.settingsForm} onSubmit={saveSettings} noValidate>
+          {SETTING_KEYS.map((key) => {
+            const [min, max] = SETTING_LIMITS[key];
+            const error = errors[key];
+            const hintId = `admin-setting-${key}-hint`;
+            const errorId = `admin-setting-${key}-error`;
+            return (
+              <label className="field" key={key}>
+                <span className="field__label">{ru.admin.settingKeys[key]}</span>
+                <input
+                  className={`field__input${error ? ' field__input--invalid' : ''}`}
+                  type="number"
+                  inputMode="numeric"
+                  step={1}
+                  min={min}
+                  max={max}
+                  aria-invalid={Boolean(error)}
+                  aria-describedby={error ? `${hintId} ${errorId}` : hintId}
+                  {...register(key, {
+                    valueAsNumber: true,
+                    validate: (value) =>
+                      (Number.isInteger(value) && value >= min && value <= max) ||
+                      ru.admin.settingInvalid(min, max),
+                  })}
+                />
+                <span className={styles.settingHint} id={hintId}>
+                  {ru.admin.settingHints[key]}
+                </span>
+                {error && (
+                  <span className="field__error" id={errorId} role="alert">
+                    {error.message}
+                  </span>
+                )}
+              </label>
+            );
+          })}
+          <button
+            className={`button ${styles.saveButton}`}
+            type="submit"
+            disabled={actions.settings.isPending}
+          >
+            {actions.settings.isPending ? ru.admin.saving : ru.profile.save}
+          </button>
+        </form>
+      )}
+      {actions.settings.isSuccess && !isDirty && (
+        <p className="alert alert--success" role="status">
+          {ru.profile.saved}
+        </p>
+      )}
+      {actions.settings.error && (
+        <p className="alert alert--error" role="alert">
+          {ru.admin.settingsError}
+        </p>
+      )}
+    </section>
+  );
+}
```

### `apps/client/src/features/admin/ui/settings/index.ts` — новый файл

```diff
@@ -0,0 +1 @@
+export * from './AdminSettingsCard';
```

### `apps/client/src/features/admin/ui/shared/AdminStates.tsx` — новый файл

```diff
@@ -0,0 +1,55 @@
+import styles from '@/features/admin/ui/AdminPanel.module.css';
+import { ru } from '@/shared/i18n';
+
+export function ZoneError({ message, onRetry }: { message: string; onRetry: () => void }) {
+  return (
+    <div className={styles.error} role="alert">
+      <span>{message}</span>
+      <button className="button button--ghost button--small" type="button" onClick={onRetry}>
+        {ru.admin.retry}
+      </button>
+    </div>
+  );
+}
+
+export function EmptyState({
+  title,
+  hint,
+  actionLabel,
+  onAction,
+}: {
+  title: string;
+  hint?: string;
+  actionLabel?: string;
+  onAction?: () => void;
+}) {
+  return (
+    <div className={styles.empty}>
+      <p className={styles.emptyTitle}>{title}</p>
+      {hint && <p className={styles.emptyHint}>{hint}</p>}
+      {actionLabel && onAction && (
+        <button className="button button--ghost button--small" type="button" onClick={onAction}>
+          {actionLabel}
+        </button>
+      )}
+    </div>
+  );
+}
+
+export function SkeletonRows({ rows = 3, columns = 3 }: { rows?: number; columns?: number }) {
+  return (
+    <>
+      {Array.from({ length: rows }, (_, row) => (
+        <tr className={styles.skeletonRow} aria-hidden="true" key={row}>
+          <td colSpan={columns}>
+            <div className={styles.skeletonCells}>
+              <span />
+              <span />
+              <span />
+            </div>
+          </td>
+        </tr>
+      ))}
+    </>
+  );
+}
```

### `apps/client/src/features/admin/ui/shared/index.ts` — новый файл

```diff
@@ -0,0 +1 @@
+export * from './AdminStates';
```

### `apps/client/src/features/admin/ui/summary/AdminSummary.tsx` — новый файл

```diff
@@ -0,0 +1,101 @@
+import type { ReactNode } from 'react';
+
+import { useAdminStats } from '@/features/admin/model/use-admin';
+import type { AdminPeriodState, Period } from '@/features/admin/model/use-admin-period';
+import styles from '@/features/admin/ui/AdminPanel.module.css';
+import { ZoneError } from '@/features/admin/ui/shared';
+import { ru } from '@/shared/i18n';
+
+function Metric({
+  label,
+  value,
+  loading,
+  danger = false,
+}: {
+  label: string;
+  value: number | undefined;
+  loading: boolean;
+  danger?: boolean;
+}) {
+  let content: ReactNode = '—';
+  if (loading) content = <span className={styles.skeletonValue} aria-hidden="true" />;
+  else if (value !== undefined) content = value;
+
+  const showDanger = danger && (value ?? 0) > 0;
+  return (
+    <div className={styles.metric}>
+      <span className={styles.metricLabel}>{label}</span>
+      <strong className={`${styles.metricValue}${showDanger ? ` ${styles.metricValueDanger}` : ''}`}>
+        {content}
+      </strong>
+    </div>
+  );
+}
+
+export function AdminSummary({ period }: { period: AdminPeriodState }) {
+  const stats = useAdminStats(period.statsParams, period.statsEnabled);
+  const enabled = period.statsEnabled;
+  const loading = stats.isLoading && enabled;
+
+  return (
+    <section className={styles.summary} aria-label={ru.admin.summary}>
+      <div className={styles.summaryHead}>
+        <h2 className={styles.panelTitle}>{ru.admin.summary}</h2>
+        <div className={styles.periodControls}>
+          <select
+            className={`field__input ${styles.periodSelect}`}
+            aria-label={ru.admin.period}
+            value={period.period}
+            onChange={(event) => period.setPeriod(event.target.value as Period)}
+          >
+            <option value="7">{ru.admin.periodDays(7)}</option>
+            <option value="30">{ru.admin.periodDays(30)}</option>
+            <option value="90">{ru.admin.periodDays(90)}</option>
+            <option value="custom">{ru.admin.customPeriod}</option>
+          </select>
+          {period.period === 'custom' && (
+            <div className={styles.dates}>
+              <input
+                className={`field__input ${styles.dateInput}`}
+                type="date"
+                aria-label={ru.admin.from}
+                value={period.from}
+                onChange={(event) => period.setFrom(event.target.value)}
+              />
+              <span aria-hidden="true">—</span>
+              <input
+                className={`field__input ${styles.dateInput}`}
+                type="date"
+                aria-label={ru.admin.to}
+                value={period.to}
+                onChange={(event) => period.setTo(event.target.value)}
+              />
+            </div>
+          )}
+        </div>
+      </div>
+      {period.hint && <p className={styles.periodHint}>{period.hint}</p>}
+      <div className={styles.metrics}>
+        <Metric
+          label={ru.admin.registrations}
+          value={enabled ? stats.data?.registrations : undefined}
+          loading={loading}
+        />
+        <Metric
+          label={ru.profile.games}
+          value={enabled ? stats.data?.games : undefined}
+          loading={loading}
+        />
+        <Metric
+          label={ru.admin.blockedCount}
+          value={enabled ? stats.data?.blocked : undefined}
+          loading={loading}
+          danger
+        />
+      </div>
+      {enabled && stats.error && (
+        <ZoneError message={ru.admin.statsError} onRetry={() => void stats.refetch()} />
+      )}
+    </section>
+  );
+}
```

### `apps/client/src/features/admin/ui/summary/index.ts` — новый файл

```diff
@@ -0,0 +1 @@
+export * from './AdminSummary';
```

### `apps/client/src/features/admin/ui/users/AdminUsersTab.tsx` — новый файл

```diff
@@ -0,0 +1,143 @@
+import { useEffect, useRef, useState } from 'react';
+
+import type { Pending } from '@/features/admin/model/types';
+import type { AdminActions } from '@/features/admin/model/use-admin';
+import { useAdminUsers } from '@/features/admin/model/use-admin';
+import styles from '@/features/admin/ui/AdminPanel.module.css';
+import { ru } from '@/shared/i18n';
+import { useDebounce } from '@/shared/lib';
+
+import { ConfirmBanner } from './ConfirmBanner';
+import { UsersTable } from './UsersTable';
+
+type StatusFilter = 'all' | 'active' | 'blocked';
+
+export function AdminUsersTab({
+  actions,
+  currentUserId,
+}: {
+  actions: AdminActions;
+  currentUserId: string;
+}) {
+  const [reason, setReason] = useState('');
+  const [page, setPage] = useState(1);
+  const [query, setQuery] = useState('');
+  const [blockedFilter, setBlockedFilter] = useState<StatusFilter>('all');
+  const [confirm, setConfirm] = useState<Pending | null>(null);
+  const [done, setDone] = useState(false);
+  const triggerRef = useRef<HTMLButtonElement | null>(null);
+  const debouncedQuery = useDebounce(query.trim(), 250);
+
+  const users = useAdminUsers({
+    page,
+    query: debouncedQuery || undefined,
+    blocked: blockedFilter === 'all' ? undefined : blockedFilter === 'blocked',
+  });
+
+  useEffect(() => {
+    if (users.data && page > users.data.pages) setPage(users.data.pages);
+  }, [users.data, page]);
+
+  const needsReason = confirm !== null && confirm.action !== 'logout';
+  const actionPending =
+    actions.block.isPending || actions.unblock.isPending || actions.logout.isPending;
+  const actionError = actions.block.error || actions.unblock.error || actions.logout.error;
+  const filtersActive = Boolean(query.trim()) || blockedFilter !== 'all';
+
+  const focusTrigger = () => {
+    if (triggerRef.current?.isConnected) triggerRef.current.focus();
+  };
+
+  const openConfirm = (target: Pending, trigger: HTMLButtonElement) => {
+    triggerRef.current = trigger;
+    actions.block.reset();
+    actions.unblock.reset();
+    actions.logout.reset();
+    setReason('');
+    setDone(false);
+    setConfirm(target);
+  };
+
+  const closeConfirm = () => {
+    setConfirm(null);
+    setReason('');
+    focusTrigger();
+  };
+
+  const runAction = (target: Pending) => {
+    const input = { id: target.id, reason: target.action === 'logout' ? '' : reason.trim() };
+    const doneHandlers = {
+      onSuccess: () => {
+        setConfirm(null);
+        setReason('');
+        setDone(true);
+        focusTrigger();
+      },
+    };
+    if (target.action === 'block') actions.block.mutate(input, doneHandlers);
+    else if (target.action === 'unblock') actions.unblock.mutate(input, doneHandlers);
+    else actions.logout.mutate(input, doneHandlers);
+  };
+
+  const resetFilters = () => {
+    setQuery('');
+    setBlockedFilter('all');
+    setPage(1);
+  };
+
+  return (
+    <>
+      <div className={styles.filters}>
+        <input
+          className={`field__input ${styles.control}`}
+          type="search"
+          aria-label={ru.admin.searchPlaceholder}
+          placeholder={ru.admin.searchPlaceholder}
+          value={query}
+          onChange={(event) => {
+            setQuery(event.target.value);
+            setPage(1);
+          }}
+        />
+        <select
+          className={`field__input ${styles.control}`}
+          aria-label={ru.admin.status}
+          value={blockedFilter}
+          onChange={(event) => {
+            setBlockedFilter(event.target.value as StatusFilter);
+            setPage(1);
+          }}
+        >
+          <option value="all">{ru.admin.statusAll}</option>
+          <option value="active">{ru.admin.active}</option>
+          <option value="blocked">{ru.admin.blocked}</option>
+        </select>
+      </div>
+      {confirm && (
+        <ConfirmBanner
+          confirm={confirm}
+          reason={reason}
+          setReason={setReason}
+          needsReason={needsReason}
+          pending={actionPending}
+          error={Boolean(actionError)}
+          onRun={() => runAction(confirm)}
+          onCancel={closeConfirm}
+        />
+      )}
+      <p className={styles.srOnly} role="status" aria-live="polite">
+        {done ? ru.admin.actionDone : ''}
+      </p>
+      <UsersTable
+        users={users}
+        page={page}
+        setPage={setPage}
+        currentUserId={currentUserId}
+        filtersActive={filtersActive}
+        onResetFilters={resetFilters}
+        onConfirm={openConfirm}
+        onClearConfirm={() => setConfirm(null)}
+      />
+    </>
+  );
+}
```

### `apps/client/src/features/admin/ui/users/ConfirmBanner.tsx` — новый файл

```diff
@@ -0,0 +1,104 @@
+import { useEffect, useRef } from 'react';
+
+import { adminActionHint, adminConfirmTitle } from '@/features/admin/model/labels';
+import type { Pending } from '@/features/admin/model/types';
+import styles from '@/features/admin/ui/AdminPanel.module.css';
+import { ru } from '@/shared/i18n';
+
+export function ConfirmBanner({
+  confirm,
+  reason,
+  setReason,
+  needsReason,
+  pending,
+  error,
+  onRun,
+  onCancel,
+}: {
+  confirm: Pending;
+  reason: string;
+  setReason: (value: string) => void;
+  needsReason: boolean;
+  pending: boolean;
+  error: boolean;
+  onRun: () => void;
+  onCancel: () => void;
+}) {
+  const reasonRef = useRef<HTMLTextAreaElement>(null);
+  const confirmRef = useRef<HTMLButtonElement>(null);
+  const title = adminConfirmTitle(confirm.action, confirm.username);
+
+  useEffect(() => {
+    const target = needsReason ? reasonRef.current : confirmRef.current;
+    target?.focus();
+  }, [confirm.id, confirm.action, needsReason]);
+
+  useEffect(() => {
+    const onKeyDown = (event: KeyboardEvent) => {
+      if (event.key === 'Escape') onCancel();
+    };
+    window.addEventListener('keydown', onKeyDown);
+    return () => window.removeEventListener('keydown', onKeyDown);
+  }, [onCancel]);
+
+  const variant =
+    confirm.action === 'block'
+      ? styles.confirmBlock
+      : confirm.action === 'unblock'
+        ? styles.confirmUnblock
+        : styles.confirmLogout;
+  const confirmButton = `button button--small${confirm.action === 'block' ? ' button--danger' : ''}`;
+
+  return (
+    <div className={`${styles.confirmBanner} ${variant}`} role="group" aria-label={title}>
+      <div className={styles.confirmHead}>
+        <p className={styles.confirmTitle}>{title}</p>
+        <p className={styles.confirmHint}>{adminActionHint(confirm.action)}</p>
+      </div>
+      {needsReason && (
+        <div className={styles.confirmReason}>
+          <label className="field">
+            <span className="field__label">{ru.admin.reason}</span>
+            <textarea
+              ref={reasonRef}
+              className={`field__input ${styles.reasonInput}`}
+              aria-describedby="admin-confirm-reason-hint"
+              value={reason}
+              onChange={(event) => setReason(event.target.value)}
+              maxLength={500}
+              rows={2}
+            />
+          </label>
+          <div className={styles.reasonMeta} id="admin-confirm-reason-hint">
+            <span>{ru.admin.reasonHint}</span>
+            <span className="tnum">{ru.admin.reasonCounter(reason.length)}</span>
+          </div>
+        </div>
+      )}
+      {error && (
+        <p className="alert alert--error" role="alert">
+          {ru.admin.actionError}
+        </p>
+      )}
+      <div className={styles.confirmActions}>
+        <button
+          ref={confirmRef}
+          className={confirmButton}
+          type="button"
+          disabled={pending || (needsReason && !reason.trim())}
+          onClick={onRun}
+        >
+          {pending ? ru.admin.saving : ru.game.confirm}
+        </button>
+        <button
+          className="button button--ghost button--small"
+          type="button"
+          disabled={pending}
+          onClick={onCancel}
+        >
+          {ru.friends.cancel}
+        </button>
+      </div>
+    </div>
+  );
+}
```

### `apps/client/src/features/admin/ui/users/UsersTable.tsx` — новый файл

```diff
@@ -0,0 +1,179 @@
+import type { AdminUserDto } from '@chess/shared';
+import type { Dispatch, SetStateAction } from 'react';
+
+import type { Pending } from '@/features/admin/model/types';
+import styles from '@/features/admin/ui/AdminPanel.module.css';
+import { EmptyState, SkeletonRows, ZoneError } from '@/features/admin/ui/shared';
+import { ru } from '@/shared/i18n';
+
+type UsersQuery = {
+  data?: { items: AdminUserDto[]; total: number; page: number; pages: number };
+  isLoading: boolean;
+  error: unknown;
+  refetch: () => unknown;
+};
+
+export function UsersTable({
+  users,
+  page,
+  setPage,
+  currentUserId,
+  filtersActive,
+  onResetFilters,
+  onConfirm,
+  onClearConfirm,
+}: {
+  users: UsersQuery;
+  page: number;
+  setPage: Dispatch<SetStateAction<number>>;
+  currentUserId: string;
+  filtersActive: boolean;
+  onResetFilters: () => void;
+  onConfirm: (pending: Pending, trigger: HTMLButtonElement) => void;
+  onClearConfirm: () => void;
+}) {
+  const items = users.data?.items ?? [];
+  const pages = users.data?.pages ?? 1;
+
+  return (
+    <div className={styles.tableWrap}>
+      <table className={styles.table}>
+        <caption className={styles.srOnly}>{ru.admin.users}</caption>
+        <thead>
+          <tr>
+            <th scope="col">{ru.admin.player}</th>
+            <th scope="col">{ru.admin.status}</th>
+            <th scope="col" className={styles.thEnd}>
+              {ru.admin.actionLabel}
+            </th>
+          </tr>
+        </thead>
+        <tbody>
+          {users.isLoading && <SkeletonRows />}
+          {users.error ? (
+            <tr>
+              <td colSpan={3}>
+                <ZoneError message={ru.admin.usersError} onRetry={() => void users.refetch()} />
+              </td>
+            </tr>
+          ) : null}
+          {!users.isLoading && !users.error && items.length === 0 && (
+            <tr>
+              <td colSpan={3}>
+                <EmptyState
+                  title={filtersActive ? ru.admin.usersEmptyFiltered : ru.admin.usersEmpty}
+                  actionLabel={filtersActive ? ru.admin.resetFilters : undefined}
+                  onAction={filtersActive ? onResetFilters : undefined}
+                />
+              </td>
+            </tr>
+          )}
+          {items.map((item) => {
+            const isProtected = item.role === 'admin' || item.id === currentUserId;
+            return (
+              <tr key={item.id}>
+                <td data-label={ru.admin.player}>
+                  <span className={styles.playerCell}>
+                    <span className={styles.username}>{item.username}</span>
+                    {item.role === 'admin' && (
+                      <span className={styles.roleBadge}>{ru.home.roleAdmin}</span>
+                    )}
+                  </span>
+                </td>
+                <td data-label={ru.admin.status}>
+                  <span className={styles.statusCell}>
+                    <span
+                      className={`${styles.status}${item.active ? '' : ` ${styles.statusBlocked}`}`}
+                    >
+                      {item.active ? ru.admin.active : ru.admin.blocked}
+                    </span>
+                    {!item.active && item.blockedReason && (
+                      <span className={styles.blockedReason} title={item.blockedReason}>
+                        {item.blockedReason}
+                      </span>
+                    )}
+                  </span>
+                </td>
+                <td data-label={ru.admin.actionLabel} className={styles.tdActions}>
+                  {isProtected ? (
+                    <span
+                      className={styles.protectedNote}
+                      title={ru.admin.protectedAccount}
+                      aria-label={ru.admin.protectedAccount}
+                    >
+                      {ru.admin.protectedShort}
+                    </span>
+                  ) : (
+                    <span className={styles.actions}>
+                      <button
+                        className={`button button--ghost button--small${item.active ? ` ${styles.dangerAction}` : ''}`}
+                        type="button"
+                        onClick={(event) =>
+                          onConfirm(
+                            {
+                              id: item.id,
+                              username: item.username,
+                              action: item.active ? 'block' : 'unblock',
+                            },
+                            event.currentTarget,
+                          )
+                        }
+                      >
+                        {item.active ? ru.admin.block : ru.admin.unblock}
+                      </button>
+                      <button
+                        className="button button--ghost button--small"
+                        type="button"
+                        onClick={(event) =>
+                          onConfirm(
+                            { id: item.id, username: item.username, action: 'logout' },
+                            event.currentTarget,
+                          )
+                        }
+                      >
+                        {ru.admin.logout}
+                      </button>
+                    </span>
+                  )}
+                </td>
+              </tr>
+            );
+          })}
+        </tbody>
+      </table>
+      {users.data && (
+        <div className={styles.pager}>
+          <span className={styles.pagerInfo}>
+            {ru.admin.pageOf(page, pages)}
+            <span aria-hidden="true"> · </span>
+            {ru.admin.totalUsers(users.data.total)}
+          </span>
+          <div className={styles.pagerActions}>
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              disabled={page <= 1}
+              onClick={() => {
+                setPage((value) => value - 1);
+                onClearConfirm();
+              }}
+            >
+              {ru.history.prev}
+            </button>
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              disabled={!users.data || page >= pages}
+              onClick={() => {
+                setPage((value) => value + 1);
+                onClearConfirm();
+              }}
+            >
+              {ru.history.next}
+            </button>
+          </div>
+        </div>
+      )}
+    </div>
+  );
+}
```

### `apps/client/src/features/admin/ui/users/index.ts` — новый файл

```diff
@@ -0,0 +1,2 @@
+export * from './AdminUsersTab';
+export * from './ConfirmBanner';
```

Граф кода обновлён командой `graphify update .` (изменены артефакты `graphify-out/`, в diff не дублируются).

## 2026-12-21 — Аудит контекста и оптимизация инструкций/скиллов OpenCode

Сжаты `AGENTS.md` (88 → 30 строк) и описания 21 → 18 скиллов (≤250 символов), детали `changes-log` вынесены в `references/`, удалены `ponytail-audit`, `subagent-driven-development` и `dispatching-parallel-agents`, добавлен `.ignore`; 60 старых разделов журнала (2026-11 и 2026-12-01…09) перенесены в `docs/archive/` (3,2 МБ → ~0,3 МБ).

```text
 .ignore                                            |    12 +
 .opencode/skills/backend-architecture/SKILL.md     |     9 +-
 .opencode/skills/brainstorming/SKILL.md            |    10 +-
 .opencode/skills/changes-log/SKILL.md              |   146 +-
 .../changes-log/references/architecture-check.md   |    92 +
 .../changes-log/references/changes-format.md       |    32 +
 .opencode/skills/code-review/SKILL.md              |     8 +-
 .../skills/dispatching-parallel-agents/SKILL.md    |    31 -
 .opencode/skills/frontend-fsd/SKILL.md             |     9 +-
 .opencode/skills/frontend-perf-guard/SKILL.md      |     7 +-
 .opencode/skills/graphify/SKILL.md                 |     6 +-
 .opencode/skills/impeccable/SKILL.md               |     6 +-
 .opencode/skills/observer-pattern/SKILL.md         |     8 +-
 .opencode/skills/ponytail-audit/SKILL.md           |   103 -
 .opencode/skills/ponytail-debt/SKILL.md            |     9 +-
 .opencode/skills/ponytail/SKILL.md                 |    11 +-
 .opencode/skills/receiving-code-review/SKILL.md    |     7 +-
 .../skills/subagent-driven-development/SKILL.md    |    27 -
 .opencode/skills/systematic-debugging/SKILL.md     |     7 +-
 .opencode/skills/tdd/SKILL.md                      |     7 +-
 .opencode/skills/ui-system-and-a11y/SKILL.md       |     8 +-
 .../skills/verification-before-completion/SKILL.md |     7 +-
 .opencode/skills/writing-for-agents/SKILL.md       |     5 +-
 .opencode/skills/writing-plans/SKILL.md            |     9 +-
 AGENTS.md                                          |   102 +-
 docs/archive/changes-2026-11.md                    | 67534 +++++++++++++++++++
 docs/archive/changes-2026-12-early.md              |  5419 ++
 27 files changed, 73208 insertions(+), 423 deletions(-)
```

## 2026-12-21 — Игровой экран: фигуры Cburnett, явный шах, крупные цели и наполнение страницы

Заменены SVG-фигуры и подсветка состояний доски, добавлены координаты, взятые фигуры/материал, таблица ходов и метаданные комнаты, упорядочены шапка/меню и мобильная раскладка; фигуры описаны в DESIGN.md, добавлена иконка вкладки.

### `apps/client/src/entities/game/model/board-view.ts` — изменён

```diff
@@ -2,6 +2,9 @@ import type { Color, GameStateDto, MoveDto, Piece, PieceType, Square } from '@ch
 import { Chess } from 'chess.js';
 
 const FILES = 'abcdefgh';
+const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
+const PIECE_VALUES: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
+const CAPTURE_ORDER: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
 
 export const PIECE_GLYPH: Record<Color, Record<PieceType, string>> = {
   w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
@@ -87,6 +90,49 @@ export function squareName(index: number): Square {
   return `${FILES[column]}${8 - row}` as Square;
 }
 
+function pieceCounts(fen: string): Record<Color, Record<PieceType, number>> {
+  const counts: Record<Color, Record<PieceType, number>> = {
+    w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
+    b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 },
+  };
+  for (const piece of parseBoard(fen)) {
+    if (piece) counts[piece.color][piece.type] += 1;
+  }
+  return counts;
+}
+
+export function capturedPieces(
+  moves: ReadonlyArray<Pick<MoveDto, 'halfmove' | 'fenAfter'>>,
+): Record<Color, PieceType[]> {
+  const captured: Record<Color, PieceType[]> = { w: [], b: [] };
+  let previousFen = STARTING_FEN;
+
+  for (const move of moves) {
+    const mover: Color = move.halfmove % 2 === 1 ? 'w' : 'b';
+    const opponent: Color = mover === 'w' ? 'b' : 'w';
+    const before = pieceCounts(previousFen)[opponent];
+    const after = pieceCounts(move.fenAfter)[opponent];
+    for (const type of CAPTURE_ORDER) {
+      for (let lost = before[type] - after[type]; lost > 0; lost -= 1) {
+        captured[mover].push(type);
+      }
+    }
+    previousFen = move.fenAfter;
+  }
+
+  for (const color of ['w', 'b'] as const) {
+    captured[color].sort((a, b) => PIECE_VALUES[b] - PIECE_VALUES[a]);
+  }
+  return captured;
+}
+
+export function materialBalance(fen: string): number {
+  return parseBoard(fen).reduce((balance, piece) => {
+    if (!piece) return balance;
+    return balance + (piece.color === 'w' ? 1 : -1) * PIECE_VALUES[piece.type];
+  }, 0);
+}
+
 export function pieceAt(fen: string, square: Square): Piece | null {
   const file = FILES.indexOf(square[0]);
   const rank = Number(square[1]);
```

### `apps/client/src/entities/game/model/board-view.test.ts` — изменён

```diff
@@ -4,10 +4,12 @@ import test from 'node:test';
 import type { GameStateDto } from '@chess/shared';
 
 import {
+  capturedPieces,
   formatClock,
   isLegalMove,
   lastMoveColor,
   legalTargets,
+  materialBalance,
   parseBoard,
   remainingMs,
   squareAriaLabel,
@@ -91,6 +93,19 @@ test('цвет последнего хода определяется по halfm
   assert.equal(lastMoveColor([{ halfmove: 1 }, { halfmove: 2 }, { halfmove: 3 }]), 'w');
 });
 
+test('взятые фигуры считаются по FEN после каждого хода', () => {
+  const moves = [
+    { halfmove: 1, fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1' },
+    { halfmove: 2, fenAfter: 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2' },
+    { halfmove: 3, fenAfter: 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 3' },
+  ];
+  const captured = capturedPieces(moves);
+  assert.deepEqual(captured.w, ['p']);
+  assert.deepEqual(captured.b, []);
+  assert.equal(materialBalance(moves[2].fenAfter), 1);
+  assert.equal(materialBalance(moves[0].fenAfter), 0);
+});
+
 test('подпись клетки содержит фигуру и состояния хода', () => {
   assert.equal(
     squareAriaLabel('e4', { piece: { color: 'w', type: 'p' }, selected: true, last: true }, 'ru'),
```

### `apps/client/src/features/game/ui/Board.tsx` — изменён

```diff
@@ -46,7 +46,11 @@ export function Board({
         const piece = pieces[index];
         // Ордера меняется при перевороте, координаты клетки — нет.
         const square = squareName(index);
-        const light = (Math.floor(index / 8) + (index % 8)) % 2 === 0;
+        const light = (Math.floor(index / 8) + index % 8) % 2 === 0;
+        const rank = Math.floor(index / 8);
+        const file = index % 8;
+        const showRank = flipped ? file === 7 : file === 0;
+        const showFile = flipped ? rank === 0 : rank === 7;
         const visual = {
           selected: selected === square,
           target: targets.includes(square),
@@ -60,6 +64,7 @@ export function Board({
           light ? 'square--light' : 'square--dark',
           visual.selected ? 'square--selected' : '',
           visual.target ? 'square--target' : '',
+          visual.target && piece ? 'square--capture' : '',
           visual.illegal ? 'square--illegal' : '',
           visual.last ? 'square--last' : '',
           visual.check ? 'square--check' : '',
@@ -93,6 +98,16 @@ export function Board({
                 <Piece type={piece.type} color={piece.color} />
               </span>
             )}
+            {showRank && (
+              <span className="square__coord square__coord--rank" aria-hidden="true">
+                {square[1]}
+              </span>
+            )}
+            {showFile && (
+              <span className="square__coord square__coord--file" aria-hidden="true">
+                {square[0]}
+              </span>
+            )}
           </button>
         );
       })}
```

### `apps/client/src/features/game/ui/Clock.tsx` — изменён

```diff
@@ -1,8 +1,9 @@
-import type { Color, GameStateDto } from '@chess/shared';
+import type { Color, GameStateDto, PieceType } from '@chess/shared';
 import { useEffect, useRef, useState } from 'react';
 
 import { formatClock, remainingMs } from '@/entities/game';
 import { ru } from '@/shared/i18n';
+import { Piece } from '@/shared/ui';
 
 import styles from './Clock.module.css';
 
@@ -13,6 +14,8 @@ interface ClockProps {
   connected: boolean;
   heldNeedsAction: boolean;
   getRttMs: () => number;
+  captured?: PieceType[];
+  advantage?: number;
 }
 
 export function Clock({
@@ -22,6 +25,8 @@ export function Clock({
   connected,
   heldNeedsAction,
   getRttMs,
+  captured = [],
+  advantage = 0,
 }: ClockProps) {
   const [now, setNow] = useState(() => Date.now());
   const anchor = useRef({
@@ -48,25 +53,46 @@ export function Clock({
     state.turn === color && state.status === 'in_progress' && connected && !heldNeedsAction;
   const colorLabel = color === 'w' ? ru.room.white : ru.room.black;
   const roleLabel = color === myColor ? ru.game.you : myColor ? ru.game.opponent : null;
+  const enemyColor: Color = color === 'w' ? 'b' : 'w';
+  const groups = Array.from(
+    captured.reduce((counts, type) => counts.set(type, (counts.get(type) ?? 0) + 1), new Map<PieceType, number>()),
+  );
 
-  const className = [
-    styles.clock,
-    active && styles.active,
-    low && styles.low,
-  ]
+  const className = [styles.clock, active && styles.active, low && styles.low]
     .filter(Boolean)
     .join(' ');
 
   return (
     <div className={className}>
-      <span className={`${styles.swatch} ${color === 'w' ? styles.swatchWhite : styles.swatchBlack}`} aria-hidden="true" />
+      <span
+        className={`${styles.swatch} ${color === 'w' ? styles.swatchWhite : styles.swatchBlack}`}
+        aria-hidden="true"
+      />
       <span className={styles.identity}>
         <span className={styles.name}>{roleLabel ?? colorLabel}</span>
         {roleLabel && <span className={styles.colorLabel}>{colorLabel}</span>}
       </span>
-      <span className={styles.time}>
-        {low && <span className={styles.lowFlag}>{ru.game.lowTime}</span>}
-        {formatClock(time)}
+      <span className={styles.right}>
+        {(groups.length > 0 || advantage > 0) && (
+          <span
+            className={styles.captured}
+            aria-label={advantage > 0 ? `${ru.game.materialAdvantage} +${advantage}` : ru.game.capturedPieces}
+          >
+            {groups.map(([type, count]) => (
+              <span key={type} className={styles.capturedGroup}>
+                <span className={styles.capturedPiece}>
+                  <Piece type={type} color={enemyColor} mono />
+                </span>
+                {count > 1 && <span className={styles.capturedCount}>×{count}</span>}
+              </span>
+            ))}
+            {advantage > 0 && <span className={styles.advantage}>+{advantage}</span>}
+          </span>
+        )}
+        <span className={styles.time}>
+          {low && <span className={styles.lowFlag}>{ru.game.lowTime}</span>}
+          {formatClock(time)}
+        </span>
       </span>
     </div>
   );
```

### `apps/client/src/features/game/ui/Clock.module.css` — изменён

```diff
@@ -2,20 +2,20 @@
   display: flex;
   align-items: center;
   gap: 10px;
-  min-height: 44px;
-  padding: 6px 12px;
-  background: var(--surface);
-  border: 1px solid var(--border);
+  min-height: 48px;
+  padding: 4px 10px;
+  border: 1px solid transparent;
   border-radius: 10px;
 }
 
 .active {
+  background: var(--accent-soft);
   border-color: var(--accent);
 }
 
 .low {
-  border-color: var(--danger);
   background: var(--danger-bg);
+  border-color: var(--danger);
 }
 
 .low .time {
@@ -24,18 +24,19 @@
 
 .swatch {
   flex: none;
-  width: 10px;
-  height: 10px;
-  border: 1px solid var(--text);
+  width: 12px;
+  height: 12px;
   border-radius: 50%;
 }
 
 .swatchWhite {
   background: var(--text);
+  box-shadow: 0 0 0 1px var(--border);
 }
 
 .swatchBlack {
   background: transparent;
+  border: 2px solid var(--text);
 }
 
 .identity {
@@ -47,22 +48,63 @@
 }
 
 .name {
-  font-size: 0.875rem;
+  font-size: 0.9rem;
   font-weight: 600;
   color: var(--text);
 }
 
 .colorLabel {
-  font-size: 0.875rem;
+  font-size: 0.8rem;
   color: var(--muted);
 }
 
+.right {
+  display: flex;
+  align-items: center;
+  gap: 10px;
+  min-width: 0;
+  margin-left: auto;
+}
+
+.captured {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 4px;
+  min-width: 0;
+  color: var(--muted);
+}
+
+.capturedGroup {
+  display: inline-flex;
+  align-items: center;
+}
+
+.capturedPiece {
+  display: block;
+  width: 17px;
+  height: 17px;
+}
+
+.capturedCount {
+  font-size: 0.7rem;
+  font-variant-numeric: tabular-nums;
+  color: var(--muted);
+}
+
+.advantage {
+  font-size: 0.78rem;
+  font-weight: 700;
+  font-variant-numeric: tabular-nums;
+  color: var(--text);
+}
+
 .time {
   display: inline-flex;
   align-items: baseline;
   gap: 6px;
-  margin-left: auto;
-  font-size: 1.1rem;
+  flex: none;
+  font-size: 1.15rem;
   font-weight: 700;
   font-variant-numeric: tabular-nums;
   color: var(--text);
@@ -73,3 +115,18 @@
   font-weight: 600;
   color: var(--danger);
 }
+
+@media (max-width: 520px) {
+  .clock {
+    gap: 8px;
+    padding: 4px 6px;
+  }
+
+  .time {
+    font-size: 1.05rem;
+  }
+
+  .lowFlag {
+    display: none;
+  }
+}
```

### `apps/client/src/features/game/ui/GameBoardArea.tsx` — изменён

```diff
@@ -1,6 +1,12 @@
 import type { Color, GameStateDto, Square } from '@chess/shared';
 
-import { kingSquare, type Premove, type PromotionPiece } from '@/entities/game';
+import {
+  capturedPieces,
+  kingSquare,
+  materialBalance,
+  type Premove,
+  type PromotionPiece,
+} from '@/entities/game';
 import type { Promotion } from '@/features/game/model/use-game-board';
 import { ru } from '@/shared/i18n';
 import { Piece } from '@/shared/ui';
@@ -10,11 +16,6 @@ import { Clock } from './Clock';
 import styles from './GameBoardArea.module.css';
 
 const PROMOTIONS: PromotionPiece[] = ['q', 'r', 'b', 'n'];
-const STATUS_TONE_CLASS = {
-  active: styles.gameStatusActive,
-  done: styles.gameStatusDone,
-  idle: '',
-} as const;
 
 interface GameBoardAreaProps {
   state: GameStateDto;
@@ -55,12 +56,9 @@ export function GameBoardArea({
 }: GameBoardAreaProps) {
   const topColor: Color = myColor === 'b' ? 'w' : 'b';
   const bottomColor: Color = topColor === 'w' ? 'b' : 'w';
-  const effectiveStatusTone =
-    state.status === 'finished'
-      ? 'done'
-      : state.status === 'in_progress' && myColor !== null && myColor === state.turn
-        ? 'active'
-        : 'idle';
+  const inProgress = state.status === 'in_progress';
+  const checking = state.isCheck && inProgress;
+  const activeTurn = inProgress && connected && myColor === state.turn && !heldNeedsAction;
 
   const statusText = () => {
     if (!connected) return ru.game.connecting;
@@ -71,33 +69,48 @@ export function GameBoardArea({
     return ru.game.statusOpponentTurn;
   };
 
-  const checkSquare =
-    state.isCheck && state.status === 'in_progress'
-      ? kingSquare(state.fen, state.turn)
-      : null;
+  const checkSquare = checking ? kingSquare(state.fen, state.turn) : null;
   const lastMove = state.moves.at(-1);
+  const captured = capturedPieces(state.moves);
+  const balance = materialBalance(state.fen);
+  const advantageFor = (color: Color) => Math.max(0, balance * (color === 'w' ? 1 : -1));
+
+  const statusClass = [
+    styles.gameStatus,
+    checking ? styles.gameStatusCheckTone : activeTurn ? styles.gameStatusActive : '',
+    state.status === 'finished' ? styles.gameStatusDone : '',
+  ]
+    .filter(Boolean)
+    .join(' ');
 
   return (
     <div className={styles.boardColumn}>
-      <p className={`${styles.gameStatus} ${STATUS_TONE_CLASS[effectiveStatusTone]}`} role="status">
-        <span className={styles.gameStatusDot} aria-hidden="true" />
-        {statusText()}
-        {state.isCheck && state.status === 'in_progress' && (
-          <span className={styles.gameStatusCheck}>{ru.game.check}</span>
-        )}
-      </p>
-
-      <div className={styles.boardClock}>
-        <Clock
-          state={state}
-          color={topColor}
-          myColor={myColor}
-          connected={connected}
-          heldNeedsAction={heldNeedsAction}
-          getRttMs={getRttMs}
-        />
+      <div className={styles.boardHeader}>
+        <p className={statusClass} role="status">
+          <span className={styles.gameStatusDot} aria-hidden="true" />
+          {statusText()}
+          {checking && <span className={styles.gameStatusCheck}>{ru.game.check}</span>}
+        </p>
+        <button
+          className="button button--ghost button--small"
+          type="button"
+          onClick={onToggleFlip}
+        >
+          {ru.game.flip}
+        </button>
       </div>
 
+      <Clock
+        state={state}
+        color={topColor}
+        myColor={myColor}
+        connected={connected}
+        heldNeedsAction={heldNeedsAction}
+        getRttMs={getRttMs}
+        captured={captured[topColor]}
+        advantage={advantageFor(topColor)}
+      />
+
       <div className={styles.boardStage}>
         <Board
           fen={state.fen}
@@ -120,7 +133,7 @@ export function GameBoardArea({
             role="group"
             aria-label={ru.game.promotion}
           >
-            <p className="field__label">{ru.game.promotion}</p>
+            <p className={styles.promotionLabel}>{ru.game.promotion}</p>
             <div className={styles.promotionChoices}>
               {PROMOTIONS.map((piece) => (
                 <button
@@ -138,23 +151,16 @@ export function GameBoardArea({
         )}
       </div>
 
-      <div className={`${styles.boardClock} ${styles.bottomRow}`}>
-        <Clock
-          state={state}
-          color={bottomColor}
-          myColor={myColor}
-          connected={connected}
-          heldNeedsAction={heldNeedsAction}
-          getRttMs={getRttMs}
-        />
-        <button
-          className="button button--ghost button--small"
-          type="button"
-          onClick={onToggleFlip}
-        >
-          {ru.game.flip}
-        </button>
-      </div>
+      <Clock
+        state={state}
+        color={bottomColor}
+        myColor={myColor}
+        connected={connected}
+        heldNeedsAction={heldNeedsAction}
+        getRttMs={getRttMs}
+        captured={captured[bottomColor]}
+        advantage={advantageFor(bottomColor)}
+      />
     </div>
   );
 }
```

### `apps/client/src/features/game/ui/GameBoardArea.module.css` — изменён

```diff
@@ -1,33 +1,30 @@
 .boardColumn {
   display: flex;
   flex-direction: column;
-  gap: 10px;
-  width: min(100%, 600px, max(320px, calc(100vh - 372px)));
+  gap: 8px;
+  width: min(100%, 634px, max(320px, calc(100vh - 390px)));
   min-width: 0;
+  padding: 12px;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 14px;
 }
 
-.boardStage {
-  position: relative;
-  width: 100%;
-}
-
-.boardClock {
-  width: 100%;
-}
-
-.bottomRow {
+.boardHeader {
   display: flex;
   align-items: center;
+  justify-content: space-between;
   gap: 8px;
+  min-height: 44px;
 }
 
-.bottomRow > :first-child {
-  flex: 1;
-  min-width: 0;
+.boardHeader > button {
+  flex: none;
 }
 
-.bottomRow > button {
-  flex: none;
+.boardStage {
+  position: relative;
+  width: 100%;
 }
 
 .promotionOverlay {
@@ -48,16 +45,17 @@
   display: flex;
   align-items: center;
   gap: 8px;
+  width: fit-content;
+  max-width: 100%;
+  min-width: 0;
   margin: 0;
-  padding: 7px 12px;
-  font-size: 0.875rem;
+  padding: 6px 12px;
+  font-size: 0.85rem;
   font-weight: 600;
   color: var(--text);
   background: var(--surface-alt);
   border: 1px solid var(--border);
   border-radius: 999px;
-  width: fit-content;
-  max-width: 100%;
 }
 
 .gameStatusDot {
@@ -81,9 +79,24 @@
   background: var(--primary);
 }
 
+.gameStatusCheckTone {
+  background: var(--danger-bg);
+  border-color: var(--danger);
+}
+
+.gameStatusCheckTone .gameStatusDot {
+  background: var(--danger);
+}
+
 .gameStatusCheck {
-  color: var(--danger);
-  font-variant-numeric: tabular-nums;
+  padding: 1px 8px;
+  font-size: 0.75rem;
+  font-weight: 700;
+  letter-spacing: 0.04em;
+  text-transform: uppercase;
+  color: var(--surface);
+  background: var(--danger);
+  border-radius: 999px;
 }
 
 .promotion {
@@ -91,6 +104,12 @@
   gap: 8px;
 }
 
+.promotionLabel {
+  margin: 0;
+  font-size: 0.875rem;
+  color: var(--muted);
+}
+
 .promotionChoices {
   display: grid;
   grid-template-columns: repeat(4, 1fr);
@@ -109,7 +128,12 @@
   cursor: pointer;
 }
 
-.promotionPiece :global(.piece) {
+.promotionPiece:hover {
+  background: var(--accent-soft);
+  border-color: var(--accent);
+}
+
+.promotionPiece svg {
   width: 34px;
   height: 34px;
 }
@@ -118,3 +142,13 @@
   font-size: 0.72rem;
   color: var(--muted);
 }
+
+@media (max-width: 900px) {
+  .boardColumn {
+    padding: 10px;
+  }
+
+  .boardHeader {
+    min-height: 40px;
+  }
+}
```

### `apps/client/src/features/game/ui/GameControls.module.css` — изменён

```diff
@@ -14,6 +14,12 @@
 .secondary :global(.button) {
   padding: 8px 10px;
   font-size: 0.875rem;
+  background: var(--surface-alt);
+  border-color: transparent;
+}
+
+.secondary :global(.button):hover:not(:disabled) {
+  border-color: var(--border);
 }
 
 .resign {
@@ -30,11 +36,11 @@
 
 @media (max-width: 900px) {
   .controls {
-    padding-top: 8px;
+    padding-top: 10px;
   }
 
   .secondary :global(.button) {
-    padding: 6px 8px;
+    padding: 7px 8px;
     font-size: 0.8125rem;
   }
 }
```

### `apps/client/src/features/game/ui/GameView.module.css` — изменён

```diff
@@ -1,25 +1,27 @@
 .table {
   display: grid;
-  grid-template-columns: minmax(0, 600px) minmax(320px, 1fr);
-  align-items: start;
+  grid-template-columns: minmax(0, 624px) minmax(300px, 1fr);
+  align-items: stretch;
   gap: 24px;
   min-width: 0;
   animation: deal 220ms cubic-bezier(0.2, 0.9, 0.25, 1);
 }
 
+.table > :first-child {
+  justify-self: center;
+}
+
 .ledger {
   display: flex;
   flex-direction: column;
   gap: 12px;
-  align-self: stretch;
   min-width: 0;
   min-height: 0;
-  max-height: calc(100vh - 176px);
   padding: 16px;
   overflow: hidden;
   background: var(--surface);
   border: 1px solid var(--border);
-  border-radius: 12px;
+  border-radius: 14px;
 }
 
 @media (max-width: 900px) {
@@ -29,18 +31,8 @@
   }
 
   .ledger {
-    gap: 8px;
-    max-height: none;
+    gap: 10px;
     padding: 12px;
-    overflow: visible;
-  }
-
-  .ledger > :nth-child(2) {
-    order: 3;
-  }
-
-  .ledger > :nth-child(3) {
-    order: 2;
   }
 }
 
```

### `apps/client/src/features/game/ui/HeldPanel.tsx` — изменён

```diff
@@ -172,11 +172,10 @@ export function HeldPanel({
     state.status !== 'finished' &&
     !illegal;
 
+  if (empty) return null;
+
   return (
-    <div
-      className={`${styles.heldSlot}${empty ? ` ${styles.heldSlotIdle}` : ''} ${HELD_TONE_CLASS[heldTone]}`}
-      aria-live="polite"
-    >
+    <div className={`${styles.heldSlot} ${HELD_TONE_CLASS[heldTone]}`} aria-live="polite">
       {body()}
     </div>
   );
```

### `apps/client/src/features/game/ui/HeldPanel.module.css` — изменён

```diff
@@ -4,6 +4,7 @@
   min-height: 44px;
   padding: 10px 12px;
   font-size: 0.875rem;
+  border: 1px solid transparent;
   border-radius: 10px;
 }
 
@@ -26,27 +27,18 @@
   font-weight: 700;
 }
 
-.heldSlotIdle {
-  min-height: 0;
-  padding: 4px 12px;
-}
-
 .heldSlotEmpty {
   margin: 0;
   font-size: 0.8125rem;
   color: var(--muted);
 }
 
-@media (max-width: 900px) {
-  .heldSlotIdle {
-    padding: 0;
-  }
-}
-
 .heldSlotActive {
   background: var(--accent-soft);
+  border-color: var(--accent);
 }
 
 .heldSlotDone {
   background: var(--surface-alt);
+  border-color: var(--border);
 }
```

### `apps/client/src/features/game/ui/MoveList.tsx` — изменён

```diff
@@ -5,6 +5,8 @@ import { ru } from '@/shared/i18n';
 
 import styles from './MoveList.module.css';
 
+const MIN_ROWS = 14;
+
 interface MoveListProps {
   moves: GameStateDto['moves'];
   notation: Notation;
@@ -13,10 +15,24 @@ interface MoveListProps {
 }
 
 export function MoveList({ moves, notation, onNotationChange, russian }: MoveListProps) {
+  const actualRows = Math.ceil(moves.length / 2);
+  const rowCount = Math.max(MIN_ROWS, actualRows);
+  const lastIndex = moves.length - 1;
+
+  const cell = (index: number) => {
+    const move = moves[index];
+    if (!move) return null;
+    return (
+      <span className={[styles.cell, index === lastIndex ? styles.cellActive : ''].filter(Boolean).join(' ')}>
+        {formatMove(move, notation, russian)}
+      </span>
+    );
+  };
+
   return (
     <div className={styles.movesBlock}>
-      <div className="moves-head">
-        <h2 className="field__label">{ru.game.moves}</h2>
+      <div className={styles.header}>
+        <h2 className={styles.title}>{ru.game.moves}</h2>
         <div className="notation-toggle" role="group" aria-label={ru.game.notation}>
           <button
             type="button"
@@ -35,16 +51,36 @@ export function MoveList({ moves, notation, onNotationChange, russian }: MoveLis
         </div>
       </div>
       {moves.length === 0 ? (
-        <p className="room-hint">{ru.game.noMoves}</p>
+        <p className={styles.movesEmpty} role="status">
+          {ru.game.noMoves}
+        </p>
       ) : (
         <ol className={styles.moves}>
-          {Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => (
-            <li key={index}>
-              <span className={styles.movesNum}>{index + 1}.</span>{' '}
-              {moves[index * 2] ? formatMove(moves[index * 2], notation, russian) : ''}{' '}
-              {moves[index * 2 + 1] ? formatMove(moves[index * 2 + 1], notation, russian) : ''}
-            </li>
-          ))}
+          {Array.from({ length: rowCount }, (_, index) => {
+            const whiteIndex = index * 2;
+            const blackIndex = whiteIndex + 1;
+            const empty = index >= actualRows;
+            return (
+              <li
+                key={index}
+                className={empty ? styles.rowEmpty : styles.row}
+                aria-hidden={empty || undefined}
+              >
+                <span className={styles.rowNum}>{index + 1}.</span>
+                {empty ? (
+                  <>
+                    <span className={styles.cell} />
+                    <span className={styles.cell} />
+                  </>
+                ) : (
+                  <>
+                    <span className={styles.cellSlot}>{cell(whiteIndex)}</span>
+                    <span className={styles.cellSlot}>{cell(blackIndex)}</span>
+                  </>
+                )}
+              </li>
+            );
+          })}
         </ol>
       )}
     </div>
```

### `apps/client/src/features/game/ui/MoveList.module.css` — изменён

```diff
@@ -2,16 +2,33 @@
   display: flex;
   flex: 1;
   flex-direction: column;
-  gap: 8px;
+  gap: 10px;
   min-height: 0;
 }
 
+.header {
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+  gap: 8px;
+  min-height: 44px;
+}
+
+.title {
+  margin: 0;
+  font-size: 0.95rem;
+  font-weight: 700;
+  color: var(--text);
+}
+
 .moves {
+  display: flex;
   flex: 1;
+  flex-direction: column;
   min-height: 0;
-  overflow: auto;
   margin: 0;
-  padding: 12px;
+  padding: 4px;
+  overflow-y: auto;
   list-style: none;
   font-size: 0.875rem;
   font-variant-numeric: tabular-nums;
@@ -20,22 +37,67 @@
   border-radius: 10px;
 }
 
-.movesNum {
-  margin-right: 6px;
+.row,
+.rowEmpty {
+  display: grid;
+  flex: 1 0 30px;
+  grid-template-columns: 32px minmax(0, 1fr) minmax(0, 1fr);
+  align-items: center;
+  max-height: 40px;
+  padding: 0 6px;
+  border-bottom: 1px solid var(--border);
+}
+
+.row:last-child,
+.rowEmpty:last-child {
+  border-bottom: 0;
+}
+
+.rowNum {
+  padding-right: 8px;
+  font-size: 0.78rem;
+  text-align: right;
   color: var(--muted);
 }
 
-.moves li {
-  padding: 2px 0;
+.rowEmpty .rowNum {
+  opacity: 0.6;
 }
 
-.moves li:last-child {
-  color: var(--text);
-  font-weight: 600;
+.cellSlot {
+  display: flex;
+  min-width: 0;
 }
 
-.moves li:last-child .movesNum {
+.cell {
+  min-width: 0;
+  padding: 4px 8px;
+  overflow: hidden;
   color: var(--text);
+  white-space: nowrap;
+  text-overflow: ellipsis;
+  border-radius: 6px;
+}
+
+.cellActive {
+  font-weight: 700;
+  background: var(--accent-soft);
+  box-shadow: inset 0 0 0 1px var(--accent);
+}
+
+.movesEmpty {
+  display: grid;
+  flex: 1;
+  place-items: center;
+  min-height: 180px;
+  margin: 0;
+  padding: 16px;
+  font-size: 0.875rem;
+  text-align: center;
+  color: var(--muted);
+  background: var(--surface-alt);
+  border: 1px dashed var(--border);
+  border-radius: 10px;
 }
 
 @media (max-width: 900px) {
@@ -45,6 +107,20 @@
 
   .moves {
     flex: none;
-    max-height: 220px;
+    max-height: 340px;
+  }
+
+  .row,
+  .rowEmpty {
+    flex: 0 0 32px;
+    max-height: none;
+  }
+
+  .rowEmpty:nth-child(n + 8) {
+    display: none;
+  }
+
+  .movesEmpty {
+    min-height: 140px;
   }
 }
```

### `apps/client/src/pages/room-detail/ui/RoomDetailPage.tsx` — изменён

```diff
@@ -53,32 +53,38 @@ export function RoomDetailPage() {
         </p>
       )}
 
-      <div className="match-heading">
-        <h1 className="page-title">{ru.room.title}</h1>
+      <div className={`match-heading ${styles.heading}`}>
+        <div className={styles.headingMain}>
+          <h1 className="page-title">{ru.room.title}</h1>
+          <p className={styles.headingMeta}>
+            <span>
+              {ru.room.time}:{' '}
+              <strong>
+                {room.timeControl
+                  ? `${room.timeControl.minutes} + ${room.timeControl.incrementSeconds}`
+                  : '—'}
+              </strong>
+            </span>
+            <span>
+              {ru.room.observers}: <strong>{room.observers.length}</strong>
+            </span>
+          </p>
+        </div>
         <button
           type="button"
-          className="match-code match-code--copy"
+          className={`match-code match-code--copy ${styles.codeButton}`}
+          aria-label={copied ? ru.room.copied : ru.room.codeCopy}
           onClick={() => {
             void navigator.clipboard?.writeText(room.code);
             setCopied(true);
           }}
         >
-          <span>{room.code}</span>
-          <span className="match-code__hint">{copied ? '✓' : '⧉'}</span>
-        </button>
-        <p className={styles.headingMeta}>
-          <span>
-            {ru.room.time}:{' '}
-            <strong>
-              {room.timeControl
-                ? `${room.timeControl.minutes} + ${room.timeControl.incrementSeconds}`
-                : '—'}
-            </strong>
-          </span>
-          <span>
-            {ru.room.observers}: <strong>{room.observers.length}</strong>
+          <span className={styles.codeLabel}>{ru.room.code}</span>
+          <span className={styles.codeValue}>{room.code}</span>
+          <span className={styles.codeState} aria-hidden="true">
+            {copied ? ru.room.copied : '⧉'}
           </span>
-        </p>
+        </button>
       </div>
 
       {room.gameId && game.state ? (
```

### `apps/client/src/pages/room-detail/ui/RoomDetailPage.module.css` — изменён

```diff
@@ -1,8 +1,24 @@
+.page {
+  max-width: 1080px;
+}
+
+.heading {
+  align-items: flex-end;
+  padding-bottom: 14px;
+  border-bottom: 1px solid var(--border);
+}
+
+.headingMain {
+  display: grid;
+  gap: 6px;
+  min-width: 0;
+}
+
 .headingMeta {
   display: flex;
-  flex-basis: 100%;
   flex-wrap: wrap;
   gap: 4px 16px;
+  margin: 0;
   font-size: 0.875rem;
   color: var(--muted);
   font-variant-numeric: tabular-nums;
@@ -13,8 +29,57 @@
   font-weight: 600;
 }
 
+.codeButton {
+  display: grid;
+  grid-template-areas:
+    'label state'
+    'value state';
+  grid-template-columns: auto auto;
+  align-items: center;
+  gap: 0 12px;
+  padding: 8px 12px;
+  text-align: left;
+  border-radius: 12px;
+}
+
+.codeLabel {
+  grid-area: label;
+  font-family: inherit;
+  font-size: 0.68rem;
+  font-weight: 600;
+  line-height: 1.3;
+  letter-spacing: 0.06em;
+  text-transform: uppercase;
+  color: var(--muted);
+}
+
+.codeValue {
+  grid-area: value;
+  font-size: 1.15rem;
+  line-height: 1.25;
+  color: var(--accent);
+}
+
+.codeState {
+  grid-area: state;
+  min-width: 18px;
+  font-size: 0.82rem;
+  font-weight: 600;
+  line-height: 1.2;
+  text-align: right;
+  color: var(--primary);
+}
+
 @media (max-width: 520px) {
   .page {
     padding: 16px 12px 32px;
   }
+
+  .heading {
+    align-items: flex-start;
+  }
+
+  .codeButton {
+    padding: 7px 10px;
+  }
 }
```

### `apps/client/src/shared/i18n/locales/ru.ts` — изменён

```diff
@@ -131,6 +131,8 @@ export const ru = {
     create: 'Создать комнату',
     joinByCode: 'Войти по коду',
     code: 'Код комнаты',
+    codeCopy: 'Скопировать код комнаты',
+    copied: 'Скопировано',
     color: 'Ваш цвет',
     white: 'Белые',
     black: 'Чёрные',
@@ -164,6 +166,8 @@ export const ru = {
     heldEmpty: 'Ожидающих действий нет',
     lowTime: 'Мало времени',
     check: 'Шах',
+    capturedPieces: 'Взятые фигуры',
+    materialAdvantage: 'Перевес в материале',
     illegalMove: 'Этот ход недоступен',
     premovePlanned: 'Ход запланирован',
     premoveCancel: 'Отменить ход',
```

### `apps/client/src/shared/i18n/locales/en.ts` — изменён

```diff
@@ -133,6 +133,8 @@ export const en = {
     create: 'Create a room',
     joinByCode: 'Join by code',
     code: 'Room code',
+    codeCopy: 'Copy room code',
+    copied: 'Copied',
     color: 'Your color',
     white: 'White',
     black: 'Black',
@@ -166,6 +168,8 @@ export const en = {
     heldEmpty: 'Nothing pending',
     lowTime: 'Low time',
     check: 'Check',
+    capturedPieces: 'Captured pieces',
+    materialAdvantage: 'Material advantage',
     illegalMove: 'That move is not available',
     premovePlanned: 'Move planned',
     premoveCancel: 'Cancel move',
```

### `apps/client/src/shared/ui/Piece.tsx` — изменён

```diff
@@ -1,64 +1,135 @@
 import type { Color, PieceType } from '@chess/shared';
 import type { ReactNode } from 'react';
 
+import styles from './Piece.module.css';
+
 interface PieceProps {
   type: PieceType;
   color: Color;
   className?: string;
+  mono?: boolean;
 }
 
-// Один силуэт на тип фигуры: все фигуры занимают одинаковую площадь и выравниваются по одной оптике.
-const SHAPES: Record<PieceType, ReactNode> = {
+// Силуэты: набор Cburnett (Colin M. L. Burnett, CC BY-SA 3.0), встроены как SVG.
+const SHAPES: Record<Color, Record<PieceType, ReactNode>> = {
+  w: {
+
   p: (
     <>
-      <circle cx="50" cy="24" r="13" />
-      <path d="M50 38c-10 0-15 8-11 16l6 16H36c-5 0-8 4-8 8v8h44v-8c0-4-3-8-8-8H55l6-16c4-8-1-16-11-16z" />
+      <path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+    </>
+  ),
+  n: (
+    <>
+      <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+      <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+      <path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.433-9.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5" fill="var(--piece-stroke)" stroke="var(--piece-stroke)" />
+    </>
+  ),
+  b: (
+    <>
+      <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="var(--piece-stroke)" strokeLinejoin="miter" />
     </>
   ),
   r: (
     <>
-      <path d="M20 16h14v12h12V16h12v12h12V16h14v24l-9 8v18H29V48l-9-8z" />
-      <path d="M24 68h52v9H24z" />
+      <path d="M9 39h27v-3H9zm3-3v-4h21v4zm-1-22V9h4v2h5V9h5v2h5V9h4v5" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="m34 14-3 3H14l-3-3" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+      <path d="M31 17v12.5H14V17" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" strokeLinejoin="miter" />
+      <path d="m31 29.5 1.5 2.5h-20l1.5-2.5" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+      <path d="M11 14h23" fill="none" stroke="var(--piece-stroke)" strokeLinejoin="miter" />
+    </>
+  ),
+  q: (
+    <>
+      <path d="M8 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0m16.5-4.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M41 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M16 8.5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M33 9a2 2 0 1 1-4 0 2 2 0 1 1 4 0" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+      <path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-14V25L7 14z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="var(--piece-stroke)" />
+    </>
+  ),
+  k: (
+    <>
+      <path d="M22.5 11.63V6M20 8h5" fill="none" stroke="var(--piece-stroke)" strokeLinejoin="miter" />
+      <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" strokeLinejoin="miter" />
+      <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+      <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke="var(--piece-stroke)" />
+    </>
+  ),
+  },
+  b: {
+
+  p: (
+    <>
+      <path d="M22.5 9a4 4 0 0 0-3.22 6.38 6.48 6.48 0 0 0-.87 10.65c-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47a6.46 6.46 0 0 0-.87-10.65A4.01 4.01 0 0 0 22.5 9z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
     </>
   ),
   n: (
     <>
-      <path d="M30 82h44v8H26v-8z" />
-      <path d="M38 78c1-14 5-23 13-33l-7-11 8-5 5 9 12-12 8 7-8 16c8 9 11 18 10 29z" />
+      <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+      <path d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.04-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-1-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-2 2.5-3c1 0 1 3 1 3" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+      <path d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0m5.43-9.75a.5 1.5 30 1 1-.86-.5.5 1.5 30 1 1 .86.5" fill="var(--piece-detail)" stroke="var(--piece-detail)" />
+      <path d="m24.55 10.4-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34s-5.79-6.64-9.19-7.16z" fill="var(--piece-detail)" stroke="none" />
     </>
   ),
   b: (
     <>
-      <path d="M50 9c9 9 14 17 14 25 0 7-4 13-9 17l11 21H34l11-21c-5-4-9-10-9-17 0-8 5-16 14-25z" />
-      <path d="M28 74h44v8H28z" />
+      <path d="M9 36c3.4-1 10.1.4 13.5-2 3.4 2.4 10.1 1 13.5 2 0 0 1.6.5 3 2-.7 1-1.6 1-3 .5-3.4-1-10.1.5-13.5-1-3.4 1.5-10.1 0-13.5 1-1.4.5-2.3.5-3-.5 1.4-2 3-2 3-2z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="var(--piece-detail)" strokeLinejoin="miter" />
+    </>
+  ),
+  r: (
+    <>
+      <path d="M9 39h27v-3H9zm3.5-7 1.5-2.5h17l1.5 2.5zm-.5 4v-4h21v4z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M14 29.5v-13h17v13z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" strokeLinejoin="miter" />
+      <path d="M14 16.5 11 14h23l-3 2.5zM11 14V9h4v2h5V9h5v2h5V9h4v5z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M12 35.5h21m-20-4h19m-18-2h17m-17-13h17M11 14h23" fill="none" stroke="var(--piece-detail)" strokeLinejoin="miter" strokeWidth="1" />
     </>
   ),
   q: (
     <>
-      <path d="M16 32l10 12 10-18 14 22 14-22 10 18 10-12-7 28H23z" />
-      <path d="M30 60h40l6 16H24z" />
-      <path d="M18 80h64v8H18z" />
+      <circle cx="6" cy="12" r="2.75" fill="var(--piece-fill)" stroke="none" />
+      <circle cx="14" cy="9" r="2.75" fill="var(--piece-fill)" stroke="none" />
+      <circle cx="22.5" cy="8" r="2.75" fill="var(--piece-fill)" stroke="none" />
+      <circle cx="31" cy="9" r="2.75" fill="var(--piece-fill)" stroke="none" />
+      <circle cx="39" cy="12" r="2.75" fill="var(--piece-fill)" stroke="none" />
+      <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M11 38.5a35 35 1 0 0 23 0" fill="none" stroke="var(--piece-stroke)" strokeLinecap="butt" />
+      <path d="M11 29a35 35 1 0 1 23 0m-21.5 2.5h20m-21 3a35 35 1 0 0 22 0m-23 3a35 35 1 0 0 24 0" fill="none" stroke="var(--piece-detail)" />
     </>
   ),
   k: (
     <>
-      <path d="M46 8h8v10h11v8H55v9H45v-9H35v-8h11z" />
-      <path d="M27 38h46l-5 18H32z" />
-      <path d="M31 56h38l7 24H24z" />
-      <path d="M18 82h64v8H18z" />
+      <path d="M22.5 11.6V6" fill="none" stroke="var(--piece-stroke)" strokeLinejoin="miter" />
+      <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" fill="var(--piece-fill)" stroke="var(--piece-stroke)" strokeLinecap="butt" strokeLinejoin="miter" />
+      <path d="M11.5 37a22.3 22.3 0 0 0 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10z" fill="var(--piece-fill)" stroke="var(--piece-stroke)" />
+      <path d="M20 8h5" fill="none" stroke="var(--piece-stroke)" strokeLinejoin="miter" />
+      <path d="M32 29.5s8.5-4 6-9.7C34.1 14 25 18 22.5 24.6v2.1-2.1C20 18 9.9 14 7 19.9c-2.5 5.6 4.8 9 4.8 9" fill="none" stroke="var(--piece-detail)" />
+      <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke="var(--piece-detail)" />
     </>
   ),
+  },
 };
 
-export function Piece({ type, color, className = '' }: PieceProps) {
+export function Piece({ type, color, className, mono = false }: PieceProps) {
   return (
     <svg
-      className={`piece piece--${color} ${className}`.trim()}
-      viewBox="0 0 100 100"
+      className={[styles.piece, color === 'w' ? styles.white : styles.black, mono ? styles.mono : '', className]
+        .filter(Boolean)
+        .join(' ')}
+      viewBox="0 0 45 45"
       aria-hidden="true"
       focusable="false"
     >
-      {SHAPES[type]}
+      <g fillRule="evenodd" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
+        {SHAPES[color][type]}
+      </g>
     </svg>
   );
 }
```

### `apps/client/src/shared/ui/Piece.module.css` — новый файл

```diff
@@ -0,0 +1,27 @@
+.piece {
+  display: block;
+  width: 100%;
+  height: 100%;
+  overflow: visible;
+}
+
+.white {
+  --piece-fill: #f8f4e8;
+  --piece-stroke: #2f271c;
+  --piece-detail: #2f271c;
+  filter: drop-shadow(0 1px 1px rgba(30, 24, 16, 0.28));
+}
+
+.black {
+  --piece-fill: #22261f;
+  --piece-stroke: #10130d;
+  --piece-detail: #d9d1bd;
+  filter: drop-shadow(0 1px 1px rgba(15, 12, 8, 0.25));
+}
+
+.mono {
+  --piece-fill: currentColor;
+  --piece-stroke: currentColor;
+  --piece-detail: transparent;
+  filter: none;
+}
```

### `apps/client/src/index.css` — изменён

```diff
@@ -115,10 +115,34 @@ select {
 }
 
 .brand {
+  display: inline-flex;
+  align-items: center;
+  gap: 8px;
   font-weight: 700;
-  font-size: 1rem;
-  letter-spacing: 0.01em;
-  color: var(--brand);
+  font-size: 1.02rem;
+  letter-spacing: -0.01em;
+  color: var(--text);
+  white-space: nowrap;
+  text-decoration: none;
+}
+
+.brand::before {
+  content: '♞';
+  display: grid;
+  place-items: center;
+  flex: none;
+  width: 28px;
+  height: 28px;
+  font-size: 1.15rem;
+  line-height: 1;
+  color: var(--primary);
+  background: var(--surface-alt);
+  border: 1px solid var(--border);
+  border-radius: 8px;
+}
+
+.brand:hover {
+  text-decoration: none;
 }
 
 .public-layout {
@@ -507,7 +531,8 @@ select {
   justify-content: space-between;
   align-items: center;
   gap: 16px;
-  padding: 16px 24px;
+  min-height: 64px;
+  padding: 0 24px;
   background: var(--surface);
   border-bottom: 1px solid var(--border);
 }
@@ -515,54 +540,68 @@ select {
 .header__side {
   display: flex;
   align-items: center;
-  gap: 12px;
+  gap: 6px;
 }
 
 .header__user {
   max-width: 180px;
   min-height: 44px;
-  padding: 6px 10px;
+  padding: 6px 12px;
   overflow: hidden;
+  font: inherit;
+  font-size: 0.9rem;
+  color: var(--text);
   text-overflow: ellipsis;
   white-space: nowrap;
-  font: inherit;
-  color: var(--muted);
   background: transparent;
-  border: 0;
-  border-radius: 8px;
+  border: 1px solid var(--border);
+  border-radius: 999px;
   cursor: pointer;
 }
 
 .header__user:hover {
-  color: var(--text);
   background: var(--surface-alt);
 }
 
 .header__nav {
   display: flex;
-  gap: 4px;
+  gap: 2px;
   margin-left: auto;
 }
 
 .header__link {
-  padding: 8px 10px;
-  border-radius: 8px;
+  position: relative;
+  display: inline-flex;
+  align-items: center;
+  min-height: 44px;
+  padding: 0 12px;
+  font-size: 0.92rem;
+  font-weight: 500;
   color: var(--muted);
-  font-size: 0.9rem;
   text-decoration: none;
+  border-radius: 8px;
+}
+
+.header__link:hover {
+  color: var(--text);
+  text-decoration: none;
+  background: var(--surface-alt);
 }
 
-.header__link:hover,
 .header__link--active {
+  font-weight: 600;
   color: var(--text);
+  background: var(--surface-alt);
 }
 
 .header__link--active::after {
   content: '';
-  display: block;
+  position: absolute;
+  right: 12px;
+  bottom: 4px;
+  left: 12px;
   height: 2px;
-  margin-top: 4px;
-  background: var(--accent);
+  background: var(--primary);
   border-radius: 2px;
 }
 
@@ -612,6 +651,12 @@ select {
   position: relative;
 }
 
+@media (min-width: 901px) {
+  .burger {
+    display: none;
+  }
+}
+
 .burger__button {
   display: grid;
   gap: 4px;
@@ -678,6 +723,11 @@ select {
   cursor: pointer;
 }
 
+.theme-toggle:hover {
+  background: var(--surface-alt);
+  border-color: var(--muted);
+}
+
 .page {
   display: grid;
   gap: 16px;
@@ -1162,11 +1212,9 @@ select {
   grid-template-rows: repeat(8, minmax(0, 1fr));
   grid-auto-rows: minmax(0, 1fr);
   container-type: inline-size;
-  border: 12px solid var(--wood);
+  border: 8px solid var(--wood);
   border-radius: 6px;
-  box-shadow:
-    inset 0 0 0 2px var(--wood-dark),
-    0 10px 22px rgba(52, 41, 23, 0.14);
+  box-shadow: inset 0 0 0 1px var(--wood-dark);
   overflow: hidden;
 }
 
@@ -1177,9 +1225,9 @@ select {
 
 .board-arrows {
   position: absolute;
-  inset: 12px;
-  width: calc(100% - 24px);
-  height: calc(100% - 24px);
+  inset: 8px;
+  width: calc(100% - 16px);
+  height: calc(100% - 16px);
   overflow: visible;
   pointer-events: none;
 }
@@ -1215,17 +1263,19 @@ select {
   content: '';
   position: absolute;
   inset: 0;
+  z-index: 0;
   pointer-events: none;
 }
 
 .square--last::before {
   background: var(--accent);
-  opacity: 0.18;
+  opacity: 0.24;
 }
 
 .square--check::before {
   background: var(--danger);
-  opacity: 0.34;
+  box-shadow: inset 0 0 0 4px rgba(0, 0, 0, 0.38);
+  opacity: 0.9;
 }
 
 .square--selected {
@@ -1240,6 +1290,7 @@ select {
   content: '×';
   position: absolute;
   inset: 0;
+  z-index: 2;
   display: grid;
   place-items: center;
   color: var(--danger);
@@ -1250,14 +1301,54 @@ select {
 
 .square--target::after {
   content: '';
-  width: 22%;
+  z-index: 2;
+  width: 30%;
   aspect-ratio: 1;
   border-radius: 50%;
   background: var(--accent);
-  opacity: 0.8;
+  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.35);
+  opacity: 0.92;
   pointer-events: none;
 }
 
+.square--capture::after {
+  width: 84%;
+  background: transparent;
+  border: 4px solid var(--accent);
+  box-shadow:
+    0 0 0 1px rgba(0, 0, 0, 0.3),
+    inset 0 0 0 1px rgba(0, 0, 0, 0.25);
+  opacity: 0.95;
+}
+
+.square__coord {
+  position: absolute;
+  z-index: 3;
+  font-size: clamp(9px, 1.9cqw, 12px);
+  font-weight: 700;
+  line-height: 1;
+  pointer-events: none;
+  user-select: none;
+}
+
+.square__coord--rank {
+  top: 4%;
+  left: 5%;
+}
+
+.square__coord--file {
+  right: 6%;
+  bottom: 4%;
+}
+
+.square--light .square__coord {
+  color: var(--board-dark);
+}
+
+.square--dark .square__coord {
+  color: var(--board-light);
+}
+
 .square--premove,
 .square--arrow-from {
   outline: 3px dashed var(--accent);
@@ -1265,6 +1356,8 @@ select {
 }
 
 .piece-holder {
+  position: relative;
+  z-index: 1;
   display: grid;
   place-items: center;
   width: 88%;
@@ -1272,32 +1365,6 @@ select {
   user-select: none;
 }
 
-.piece {
-  display: block;
-  width: 100%;
-  height: 100%;
-  overflow: visible;
-}
-
-.piece path,
-.piece circle {
-  fill: currentColor;
-  stroke: var(--piece-stroke);
-  stroke-width: 2.5;
-  stroke-linejoin: round;
-}
-
-.piece--w {
-  color: #f7f2e6;
-  --piece-stroke: #5b4931;
-  filter: drop-shadow(0 1px 1px rgba(36, 28, 18, 0.35));
-}
-
-.piece--b {
-  color: #22271f;
-  --piece-stroke: #e8dfc6;
-}
-
 
 
 
@@ -1460,12 +1527,6 @@ select {
 
 
 
-.piece {
-  width: 34px;
-  height: 34px;
-}
-
-
 .room-actions {
   display: grid;
   gap: 12px;
@@ -2070,15 +2131,36 @@ select {
   align-items: center;
   gap: 6px;
   min-height: 44px;
+  padding: 0 10px;
   font-weight: 600;
   color: var(--text);
   text-decoration: none;
+  border: 1px solid var(--border);
+  border-radius: 999px;
+}
+
+.notification-bell:hover {
+  background: var(--surface-alt);
+  text-decoration: none;
 }
 
 .notification-bell__icon {
   flex: none;
-  width: 20px;
-  height: 20px;
+  width: 18px;
+  height: 18px;
+}
+
+.notification-bell__label {
+  display: none;
+}
+
+.notification-bell .badge {
+  padding: 0 5px;
+  font-size: 0.72rem;
+  line-height: 1.5;
+  color: var(--surface);
+  background: var(--accent);
+  border-color: var(--accent);
 }
 
 @media (max-width: 900px) {
@@ -2360,8 +2442,8 @@ select {
 
 /* Stage 1: Layout & Auth Minimalist Overrides */
 .header {
-  min-height: 56px;
-  padding: 0 20px;
+  min-height: 64px;
+  padding: 0 24px;
   background: var(--surface);
   border-bottom: 1px solid var(--border);
   box-shadow: none;
@@ -2370,7 +2452,7 @@ select {
 .header__left {
   display: flex;
   align-items: center;
-  gap: 24px;
+  gap: 20px;
   min-width: 0;
 }
 
@@ -2601,3 +2683,35 @@ select {
   padding: 10px 12px;
   border-bottom: 1px solid var(--border);
 }
+
+@media (max-width: 520px) {
+  .header {
+    gap: 4px;
+    padding: 0 12px;
+  }
+
+  .header__left {
+    gap: 6px;
+  }
+
+  .header__side {
+    gap: 4px;
+  }
+
+  .brand {
+    gap: 6px;
+    font-size: 0.95rem;
+  }
+
+  .brand::before {
+    width: 26px;
+    height: 26px;
+    font-size: 1rem;
+  }
+}
+
+@media (max-width: 420px) {
+  .notification-bell {
+    display: none;
+  }
+}
```

### `apps/client/index.html` — изменён

```diff
@@ -4,6 +4,10 @@
     <meta charset="UTF-8" />
     <meta name="viewport" content="width=device-width, initial-scale=1.0" />
     <title>Chess Platform</title>
+    <link
+      rel="icon"
+      href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23201e1a'/%3E%3Ctext x='32' y='49' text-anchor='middle' font-size='44' fill='%233fa36c'%3E%E2%99%9E%3C/text%3E%3C/svg%3E"
+    />
   </head>
   <body>
     <div id="root"></div>
```

### `DESIGN.md` — изменён

```diff
@@ -134,7 +134,7 @@ components:
 
 ## Typography
 
-Один Inter с системным fallback. Иерархия строится размером, весом и межстрочным интервалом, а не сменой гарнитуры. Для фигур — системные шахматные глифы.
+Один Inter с системным fallback. Иерархия строится размером, весом и межстрочным интервалом, а не сменой гарнитуры. Для фигур — набор SVG-силуэтов Cburnett.
 
 ### Hierarchy
 
```
## 2026-12-20 — Сид тестовых игроков и администратора при старте

`TestUsersSeedService` на `OnApplicationBootstrap` идемпотентно создаёт/восстанавливает двух тестовых игроков и администратора (`player1@example.com`, `player2@example.com`, `admin@example.com`, пароль `Passw0rd123`); обновление в `PrismaUserRepository.save` теперь снимает блокировку (`blockedReason: null`).

### `apps/server/src/auth/application/index.ts` — изменён

```diff
@@ -1,4 +1,5 @@
 export * from './auth.constants';
 export * from './auth.types';
 export * from './email';
+export * from './seed';
 export * from './services';
```

### `apps/server/src/auth/auth.module.ts` — изменён

```diff
@@ -11,6 +11,7 @@ import {
   MAILER,
   SESSION_REPOSITORY,
   SessionService,
+  TestUsersSeedService,
   TokenService,
   USER_REPOSITORY,
 } from '@/auth/application';
@@ -32,6 +33,7 @@ import { AuthController, HttpAuthGuard, WsAuthGuard } from '@/auth/presentation'
     SessionService,
     TokenService,
     AuthCleanupService,
+    TestUsersSeedService,
     EmailQueueService,
     HttpAuthGuard,
     WsAuthGuard,
```

### `apps/server/src/auth/infrastructure/repositories/prisma-user.repository.ts` — изменён

```diff
@@ -53,7 +53,7 @@ export class PrismaUserRepository implements IUserRepository {
         role: user.role,
         countryCode: user.countryCode ?? null,
         emailVerifiedAt: user.emailVerifiedAt,
-        blockedReason: user.blockedReason,
+        blockedReason: user.blockedReason ?? null,
         updatedAt: user.updated_at,
       },
     });
```

### `apps/server/src/auth/application/seed/index.ts` — новый файл

```diff
@@ -0,0 +1 @@
+export * from './test-users-seed.service';
```

### `apps/server/src/auth/application/seed/test-users-seed.service.ts` — новый файл

```diff
@@ -0,0 +1,76 @@
+import { Inject, Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
+import * as bcrypt from 'bcryptjs';
+import { createHash } from 'crypto';
+
+import { BCRYPT_COST, BCRYPT_PREHASH, USER_REPOSITORY } from '@/auth/application/auth.constants';
+import { IUserRepository, User, UserId, UserRole } from '@/auth/domain';
+
+const TEST_PASSWORD = 'Passw0rd123';
+
+const TEST_ACCOUNTS: ReadonlyArray<{
+  email: string;
+  username: string;
+  role: UserRole;
+}> = [
+  { email: 'player1@example.com', username: 'player1', role: 'player' },
+  { email: 'player2@example.com', username: 'player2', role: 'player' },
+  { email: 'admin@example.com', username: 'admin_test', role: 'admin' },
+];
+
+@Injectable()
+export class TestUsersSeedService implements OnApplicationBootstrap {
+  private readonly logger = new Logger(TestUsersSeedService.name);
+
+  constructor(
+    @Inject(USER_REPOSITORY)
+    private readonly userRepository: IUserRepository,
+  ) {}
+
+  public async onApplicationBootstrap(): Promise<void> {
+    try {
+      for (const account of TEST_ACCOUNTS) {
+        await this.ensureAccount(account);
+      }
+      this.logger.log(
+        `Тестовые учётные записи готовы: ${TEST_ACCOUNTS.map(({ email, role }) => `${email} (${role})`).join(', ')}`,
+      );
+    } catch (error) {
+      this.logger.error(error instanceof Error ? error.stack : String(error));
+    }
+  }
+
+  private async ensureAccount(account: (typeof TEST_ACCOUNTS)[number]): Promise<void> {
+    const existing = await this.userRepository.findByEmail(account.email);
+    const passwordHash = await this.hashPassword(TEST_PASSWORD);
+    const now = new Date();
+
+    if (existing) {
+      await this.userRepository.save(
+        User.restore(UserId.create(existing.id), {
+          email: existing.email,
+          username: existing.username,
+          usernameNormalized: existing.usernameNormalized,
+          passwordHash,
+          role: account.role,
+          countryCode: existing.countryCode,
+          consentAt: existing.consentAt,
+          emailVerifiedAt: now,
+          created_at: existing.created_at,
+          updated_at: now,
+        }),
+      );
+      return;
+    }
+
+    const user = User.create(account.email, account.username, passwordHash, now, account.role);
+    user.verifyEmail(now);
+    await this.userRepository.save(user);
+  }
+
+  private async hashPassword(password: string): Promise<string> {
+    const input = BCRYPT_PREHASH
+      ? createHash('sha256').update(password).digest('base64')
+      : password;
+    return bcrypt.hash(input, BCRYPT_COST);
+  }
+}
```

### `apps/server/src/auth/application/seed/test-users-seed.service.spec.ts` — новый файл

```diff
@@ -0,0 +1,105 @@
+import * as bcrypt from 'bcryptjs';
+import { createHash } from 'crypto';
+
+import { IUserRepository, User, UserId } from '@/auth/domain';
+
+import { TestUsersSeedService } from './test-users-seed.service';
+
+const PASSWORD = 'Passw0rd123';
+
+class InMemoryUserRepository implements IUserRepository {
+  public readonly users = new Map<string, User>();
+
+  public async findById(id: UserId): Promise<User | null> {
+    return this.users.get(id.value) ?? null;
+  }
+
+  public async findByEmail(email: string): Promise<User | null> {
+    return (
+      [...this.users.values()].find((user) => user.email === User.normalizeEmail(email)) ?? null
+    );
+  }
+
+  public async findByUsernameNormalized(username: string): Promise<User | null> {
+    return (
+      [...this.users.values()].find(
+        (user) => user.usernameNormalized === User.normalizeUsername(username),
+      ) ?? null
+    );
+  }
+
+  public async save(user: User): Promise<void> {
+    this.users.set(user.id, user);
+  }
+
+  public async deleteAccount(id: UserId): Promise<void> {
+    this.users.delete(id.value);
+  }
+
+  public async deleteExpiredUnverified(): Promise<number> {
+    return 0;
+  }
+}
+
+function prehash(password: string): string {
+  return createHash('sha256').update(password).digest('base64');
+}
+
+describe('TestUsersSeedService', () => {
+  let users: InMemoryUserRepository;
+  let service: TestUsersSeedService;
+
+  beforeEach(() => {
+    users = new InMemoryUserRepository();
+    service = new TestUsersSeedService(users);
+  });
+
+  it('создаёт двух тестовых игроков и администратора', async () => {
+    await service.onApplicationBootstrap();
+
+    const all = [...users.users.values()];
+    expect(all).toHaveLength(3);
+    expect(all.filter((user) => user.role === 'player')).toHaveLength(2);
+    expect(all.filter((user) => user.role === 'admin')).toHaveLength(1);
+    expect(all.map((user) => user.email).sort()).toEqual([
+      'admin@example.com',
+      'player1@example.com',
+      'player2@example.com',
+    ]);
+
+    for (const user of all) {
+      expect(user.isEmailVerified).toBe(true);
+      expect(bcrypt.compareSync(prehash(PASSWORD), user.password)).toBe(true);
+    }
+  });
+
+  it('идемпотентно восстанавливает тестовую учётку администратора', async () => {
+    await service.onApplicationBootstrap();
+    const admin = [...users.users.values()].find((user) => user.email === 'admin@example.com')!;
+    const now = new Date();
+
+    await users.save(
+      User.restore(UserId.create(admin.id), {
+        email: admin.email,
+        username: admin.username,
+        usernameNormalized: admin.usernameNormalized,
+        passwordHash: bcrypt.hashSync('other-password', 4),
+        role: 'player',
+        consentAt: admin.consentAt,
+        created_at: admin.created_at,
+        updated_at: now,
+        blockedReason: 'blocked',
+      }),
+    );
+
+    await service.onApplicationBootstrap();
+
+    const all = [...users.users.values()];
+    expect(all).toHaveLength(3);
+    const restored = all.find((user) => user.email === 'admin@example.com')!;
+    expect(restored.role).toBe('admin');
+    expect(restored.isEmailVerified).toBe(true);
+    expect(restored.blockedReason).toBeUndefined();
+    expect(bcrypt.compareSync(prehash(PASSWORD), restored.password)).toBe(true);
+  });
+});
```

### `docs/runbook.md` — изменён

```diff
@@ -59,3 +59,15 @@ pnpm dev:frontend
 Сервисы `backend`/`frontend` в `docker-compose.yml` закомментированы: приложение
 запускается локально через pnpm, в Docker поднимается только БД.
 
+### Тестовые учётные записи
+
+При старте сервер создаёт или восстанавливает три тестовые учётные записи:
+
+| Роль | Email | Username | Пароль |
+| --- | --- | --- | --- |
+| Игрок | `player1@example.com` | `player1` | `Passw0rd123` |
+| Игрок | `player2@example.com` | `player2` | `Passw0rd123` |
+| Администратор | `admin@example.com` | `admin_test` | `Passw0rd123` |
+
+Войти можно по email или username.
+
```

## 2026-12-20 — Исправлен `pnpm run dev` (watch-сервер Nest)

Nest CLI удаляет `dist` при старте watch-режима, а `incremental` из `tsconfig.json` заставлял TypeScript считать сборку актуальной по `tsconfig.build.tsbuildinfo` и не эмитить `dist/main`; для build-конфига инкрементальная сборка отключена.

### `apps/server/tsconfig.build.json` — изменён

```diff
@@ -1,7 +1,8 @@
 {
   "extends": "./tsconfig.json",
   "compilerOptions": {
-    "outDir": "./dist"
+    "outDir": "./dist",
+    "incremental": false
   },
   "include": ["src/**/*"]
 }
```

## 2026-12-20 — Редизайн экрана живой партии «стол + бланк»

Экран комнаты с партией пересобран без вложенной карточки: доска вписывается в высоту вьюпорта, справа один «бланк» с ходами и действиями, часы стали плашками игроков, добавлены контроль времени/наблюдатели/роль соперника, исправлены мобильная шапка, контраст и mock-ходы.

### `apps/client/src/pages/room-detail/ui/RoomDetailPage.tsx` — изменён

```diff
@@ -9,6 +9,8 @@ import { RoomActions } from '@/features/room-actions';
 import { ApiError } from '@/shared/api';
 import { ru } from '@/shared/i18n';
 
+import styles from './RoomDetailPage.module.css';
+
 function errorText(error: unknown): string {
   return error instanceof ApiError ? error.message : ru.common.unknownError;
 }
@@ -44,7 +46,7 @@ export function RoomDetailPage() {
   const finished = game.state?.status === 'finished';
 
   return (
-    <div className="page page--wide">
+    <div className={`page page--wide ${styles.page}`}>
       {!game.state && game.error && (
         <p className="alert alert--error" role="alert">
           {game.error}
@@ -64,6 +66,19 @@ export function RoomDetailPage() {
           <span>{room.code}</span>
           <span className="match-code__hint">{copied ? '✓' : '⧉'}</span>
         </button>
+        <p className={styles.headingMeta}>
+          <span>
+            {ru.room.time}:{' '}
+            <strong>
+              {room.timeControl
+                ? `${room.timeControl.minutes} + ${room.timeControl.incrementSeconds}`
+                : '—'}
+            </strong>
+          </span>
+          <span>
+            {ru.room.observers}: <strong>{room.observers.length}</strong>
+          </span>
+        </p>
       </div>
 
       {room.gameId && game.state ? (
```

### `apps/client/src/features/game/ui/GameView.tsx` — изменён

```diff
@@ -77,7 +77,7 @@ export function GameView({
           </button>
         </p>
       )}
-      <div className={`match-card ${styles.matchCardLive}`}>
+      <div className={styles.table}>
         <GameBoardArea
           state={state}
           myColor={myColor}
@@ -97,7 +97,7 @@ export function GameView({
           onPromotion={board.onPromotion}
         />
 
-        <div className="match-panel">
+        <div className={styles.ledger}>
           <HeldPanel
             state={state}
             drawByMe={drawByMe}
```

### `apps/client/src/features/game/ui/GameView.module.css` — изменён

```diff
@@ -1,7 +1,55 @@
-.matchCardLive {
+.table {
+  display: grid;
+  grid-template-columns: minmax(0, 600px) minmax(320px, 1fr);
+  align-items: start;
+  gap: 24px;
+  min-width: 0;
   animation: deal 220ms cubic-bezier(0.2, 0.9, 0.25, 1);
 }
 
+.ledger {
+  display: flex;
+  flex-direction: column;
+  gap: 12px;
+  align-self: stretch;
+  min-width: 0;
+  min-height: 0;
+  max-height: calc(100vh - 176px);
+  padding: 16px;
+  overflow: hidden;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 12px;
+}
+
+@media (max-width: 900px) {
+  .table {
+    grid-template-columns: 1fr;
+    gap: 12px;
+  }
+
+  .ledger {
+    gap: 8px;
+    max-height: none;
+    padding: 12px;
+    overflow: visible;
+  }
+
+  .ledger > :nth-child(2) {
+    order: 3;
+  }
+
+  .ledger > :nth-child(3) {
+    order: 2;
+  }
+}
+
+@media (prefers-reduced-motion: reduce) {
+  .table {
+    animation: none;
+  }
+}
+
 @keyframes deal {
   from {
     transform: translateY(6px);
```

### `apps/client/src/features/game/ui/GameBoardArea.tsx` — изменён

```diff
@@ -55,7 +55,12 @@ export function GameBoardArea({
 }: GameBoardAreaProps) {
   const topColor: Color = myColor === 'b' ? 'w' : 'b';
   const bottomColor: Color = topColor === 'w' ? 'b' : 'w';
-  const effectiveStatusTone = state.status === 'finished' ? 'done' : 'idle';
+  const effectiveStatusTone =
+    state.status === 'finished'
+      ? 'done'
+      : state.status === 'in_progress' && myColor !== null && myColor === state.turn
+        ? 'active'
+        : 'idle';
 
   const statusText = () => {
     if (!connected) return ru.game.connecting;
@@ -73,7 +78,7 @@ export function GameBoardArea({
   const lastMove = state.moves.at(-1);
 
   return (
-    <div className="match-board-column">
+    <div className={styles.boardColumn}>
       <p className={`${styles.gameStatus} ${STATUS_TONE_CLASS[effectiveStatusTone]}`} role="status">
         <span className={styles.gameStatusDot} aria-hidden="true" />
         {statusText()}
@@ -82,7 +87,7 @@ export function GameBoardArea({
         )}
       </p>
 
-      <div className={`${styles.boardClock} board-clock--top`}>
+      <div className={styles.boardClock}>
         <Clock
           state={state}
           color={topColor}
@@ -133,7 +138,7 @@ export function GameBoardArea({
         )}
       </div>
 
-      <div className={`${styles.boardClock} board-clock--bottom`}>
+      <div className={`${styles.boardClock} ${styles.bottomRow}`}>
         <Clock
           state={state}
           color={bottomColor}
@@ -142,9 +147,6 @@ export function GameBoardArea({
           heldNeedsAction={heldNeedsAction}
           getRttMs={getRttMs}
         />
-      </div>
-
-      <div className={styles.boardTools}>
         <button
           className="button button--ghost button--small"
           type="button"
```

### `apps/client/src/features/game/ui/GameBoardArea.module.css` — изменён

```diff
@@ -1,16 +1,33 @@
+.boardColumn {
+  display: flex;
+  flex-direction: column;
+  gap: 10px;
+  width: min(100%, 600px, max(320px, calc(100vh - 372px)));
+  min-width: 0;
+}
+
 .boardStage {
   position: relative;
   width: 100%;
 }
 
-.boardClock,
-.boardTools {
+.boardClock {
   width: 100%;
 }
 
-.boardTools {
+.bottomRow {
   display: flex;
-  justify-content: flex-end;
+  align-items: center;
+  gap: 8px;
+}
+
+.bottomRow > :first-child {
+  flex: 1;
+  min-width: 0;
+}
+
+.bottomRow > button {
+  flex: none;
 }
 
 .promotionOverlay {
```

### `apps/client/src/features/game/ui/Clock.tsx` — изменён

```diff
@@ -4,6 +4,8 @@ import { useEffect, useRef, useState } from 'react';
 import { formatClock, remainingMs } from '@/entities/game';
 import { ru } from '@/shared/i18n';
 
+import styles from './Clock.module.css';
+
 interface ClockProps {
   state: GameStateDto;
   color: Color;
@@ -44,17 +46,28 @@ export function Clock({
   const low = time !== undefined && time < 30_000;
   const active =
     state.turn === color && state.status === 'in_progress' && connected && !heldNeedsAction;
+  const colorLabel = color === 'w' ? ru.room.white : ru.room.black;
+  const roleLabel = color === myColor ? ru.game.you : myColor ? ru.game.opponent : null;
+
+  const className = [
+    styles.clock,
+    active && styles.active,
+    low && styles.low,
+  ]
+    .filter(Boolean)
+    .join(' ');
 
   return (
-    <div
-      className={`clock clock--${color}${active ? ' clock--active' : ''}${low ? ' clock--low' : ''}`}
-    >
-      <span className="clock__swatch" aria-hidden="true" />
-      <span className="clock__name">
-        {color === myColor ? ru.game.you : color === 'w' ? ru.room.white : ru.room.black}
-        {low && <span className="clock__flag">{ru.game.lowTime}</span>}
+    <div className={className}>
+      <span className={`${styles.swatch} ${color === 'w' ? styles.swatchWhite : styles.swatchBlack}`} aria-hidden="true" />
+      <span className={styles.identity}>
+        <span className={styles.name}>{roleLabel ?? colorLabel}</span>
+        {roleLabel && <span className={styles.colorLabel}>{colorLabel}</span>}
+      </span>
+      <span className={styles.time}>
+        {low && <span className={styles.lowFlag}>{ru.game.lowTime}</span>}
+        {formatClock(time)}
       </span>
-      <span className="clock__time">{formatClock(time)}</span>
     </div>
   );
 }
```

### `apps/client/src/features/game/ui/GameControls.tsx` — изменён

```diff
@@ -26,35 +26,37 @@ export function GameControls({
   if (!canAct) return null;
 
   return (
-    <div className={`actions ${styles.actionsGame}`}>
-      {state.moves.length < 2 && (
+    <div className={styles.controls}>
+      <div className={styles.secondary}>
+        {state.moves.length < 2 && (
+          <button
+            className="button button--ghost"
+            type="button"
+            disabled={confirming}
+            onClick={onAbort}
+          >
+            {ru.game.abort}
+          </button>
+        )}
         <button
           className="button button--ghost"
           type="button"
-          disabled={confirming}
-          onClick={onAbort}
+          disabled={Boolean(state.drawOffer) || confirming}
+          onClick={onDraw}
         >
-          {ru.game.abort}
+          {ru.game.drawOffer}
         </button>
-      )}
-      <button
-        className="button button--ghost"
-        type="button"
-        disabled={Boolean(state.drawOffer) || confirming}
-        onClick={onDraw}
-      >
-        {ru.game.drawOffer}
-      </button>
-      <button
-        className="button button--ghost"
-        type="button"
-        disabled={Boolean(state.takebackRequest)}
-        onClick={onTakeback}
-      >
-        {ru.game.takeback}
-      </button>
+        <button
+          className="button button--ghost"
+          type="button"
+          disabled={Boolean(state.takebackRequest)}
+          onClick={onTakeback}
+        >
+          {ru.game.takeback}
+        </button>
+      </div>
       <button
-        className="button button--danger"
+        className={`button ${styles.resign}`}
         type="button"
         disabled={confirming}
         onClick={onResign}
```

### `apps/client/src/features/game/ui/GameControls.module.css` — изменён

```diff
@@ -1,8 +1,40 @@
-.actionsGame {
+.controls {
+  display: grid;
+  gap: 8px;
   padding-top: 12px;
   border-top: 1px solid var(--border);
 }
 
-.actionsGame :global(.button--danger) {
-  margin-left: auto;
+.secondary {
+  display: grid;
+  grid-template-columns: repeat(2, minmax(0, 1fr));
+  gap: 8px;
+}
+
+.secondary :global(.button) {
+  padding: 8px 10px;
+  font-size: 0.875rem;
+}
+
+.resign {
+  justify-self: start;
+  color: var(--danger);
+  background: transparent;
+  border-color: var(--danger);
+}
+
+.resign:hover:not(:disabled) {
+  filter: none;
+  background: var(--danger-bg);
+}
+
+@media (max-width: 900px) {
+  .controls {
+    padding-top: 8px;
+  }
+
+  .secondary :global(.button) {
+    padding: 6px 8px;
+    font-size: 0.8125rem;
+  }
 }
```

### `apps/client/src/features/game/ui/HeldPanel.tsx` — изменён

```diff
@@ -162,8 +162,21 @@ export function HeldPanel({
     return <p className={styles.heldSlotEmpty}>{ru.game.heldEmpty}</p>;
   };
 
+  const empty =
+    !confirmAction &&
+    !drawByThem &&
+    !takebackByThem &&
+    !drawByMe &&
+    !takebackByMe &&
+    !planned &&
+    state.status !== 'finished' &&
+    !illegal;
+
   return (
-    <div className={`${styles.heldSlot} ${HELD_TONE_CLASS[heldTone]}`} aria-live="polite">
+    <div
+      className={`${styles.heldSlot}${empty ? ` ${styles.heldSlotIdle}` : ''} ${HELD_TONE_CLASS[heldTone]}`}
+      aria-live="polite"
+    >
       {body()}
     </div>
   );
```

### `apps/client/src/features/game/ui/HeldPanel.module.css` — изменён

```diff
@@ -1,11 +1,10 @@
 .heldSlot {
   display: flex;
   align-items: center;
-  min-height: 64px;
+  min-height: 44px;
   padding: 10px 12px;
-  font-size: 0.9rem;
-  border-top: 1px solid var(--border);
-  border-bottom: 1px solid var(--border);
+  font-size: 0.875rem;
+  border-radius: 10px;
 }
 
 .heldSlotBody {
@@ -27,14 +26,25 @@
   font-weight: 700;
 }
 
+.heldSlotIdle {
+  min-height: 0;
+  padding: 4px 12px;
+}
+
 .heldSlotEmpty {
   margin: 0;
+  font-size: 0.8125rem;
   color: var(--muted);
 }
 
+@media (max-width: 900px) {
+  .heldSlotIdle {
+    padding: 0;
+  }
+}
+
 .heldSlotActive {
   background: var(--accent-soft);
-  border-color: var(--accent);
 }
 
 .heldSlotDone {
```

### `apps/client/src/features/game/ui/MoveList.tsx` — изменён

```diff
@@ -16,7 +16,7 @@ export function MoveList({ moves, notation, onNotationChange, russian }: MoveLis
   return (
     <div className={styles.movesBlock}>
       <div className="moves-head">
-        <h3 className="field__label">{ru.game.moves}</h3>
+        <h2 className="field__label">{ru.game.moves}</h2>
         <div className="notation-toggle" role="group" aria-label={ru.game.notation}>
           <button
             type="button"
```

### `apps/client/src/features/game/ui/MoveList.module.css` — изменён

```diff
@@ -1,17 +1,21 @@
 .movesBlock {
-  display: grid;
+  display: flex;
+  flex: 1;
+  flex-direction: column;
   gap: 8px;
+  min-height: 0;
 }
 
 .moves {
-  max-height: 180px;
+  flex: 1;
+  min-height: 0;
   overflow: auto;
   margin: 0;
   padding: 12px;
   list-style: none;
-  font-size: 0.9rem;
+  font-size: 0.875rem;
   font-variant-numeric: tabular-nums;
-  background: var(--surface);
+  background: var(--surface-alt);
   border: 1px solid var(--border);
   border-radius: 10px;
 }
@@ -30,24 +34,17 @@
   font-weight: 600;
 }
 
-.moves button {
-  padding: 2px 6px;
-  font: inherit;
-  color: inherit;
-  background: transparent;
-  border: 0;
-  border-radius: 6px;
-  cursor: pointer;
+.moves li:last-child .movesNum {
+  color: var(--text);
 }
 
-.moves button:hover,
-.moves :global(button.moves__active) {
-  color: var(--primary-text);
-  background: var(--primary);
-}
+@media (max-width: 900px) {
+  .movesBlock {
+    flex: none;
+  }
 
-.moves {
-  background: var(--surface-alt);
-  border: 1px solid var(--border);
-  border-radius: 8px;
+  .moves {
+    flex: none;
+    max-height: 220px;
+  }
 }
```

### `apps/client/src/features/notifications/ui/NotificationBell.tsx` — изменён

```diff
@@ -18,8 +18,17 @@ export function NotificationBell() {
   }, [count]);
 
   return (
-    <Link className="notification-bell" to="/notifications">
-      {ru.notifications.title}
+    <Link className="notification-bell" to="/notifications" aria-label={ru.notifications.title}>
+      <svg className="notification-bell__icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
+        <path
+          d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"
+          stroke="currentColor"
+          strokeWidth="2"
+          strokeLinecap="round"
+          strokeLinejoin="round"
+        />
+      </svg>
+      <span className="notification-bell__label">{ru.notifications.title}</span>
       {count > 0 && <span className="badge">{count}</span>}
     </Link>
   );
```

### `apps/client/src/shared/api/mock.ts` — изменён

```diff
@@ -34,7 +34,24 @@ export const MOCK_GAME_STATE: GameStateDto = {
   isCheckmate: false,
   isDraw: false,
   winner: null,
-  moves: [],
+  moves: [
+    {
+      halfmove: 1,
+      from: 'e2',
+      to: 'e4',
+      san: 'e4',
+      uci: 'e2e4',
+      fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
+    },
+    {
+      halfmove: 2,
+      from: 'e7',
+      to: 'e5',
+      san: 'e5',
+      uci: 'e7e5',
+      fenAfter: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
+    },
+  ],
   whiteTimeMs: 295000,
   blackTimeMs: 298000,
   serverTime: new Date().toISOString(),
```

### `apps/client/src/shared/i18n/locales/ru.ts` — изменён

```diff
@@ -153,6 +153,7 @@ export const ru = {
   game: {
     boardLabel: 'Шахматная доска',
     you: 'Вы',
+    opponent: 'Соперник',
     seated: 'За столом',
     connecting: 'Подключение к партии…',
     statusYourTurn: 'Ваш ход',
```

### `apps/client/src/shared/i18n/locales/en.ts` — изменён

```diff
@@ -155,6 +155,7 @@ export const en = {
   game: {
     boardLabel: 'Chess board',
     you: 'You',
+    opponent: 'Opponent',
     seated: 'Seated',
     connecting: 'Connecting to the game…',
     statusYourTurn: 'Your turn',
```

### `apps/client/src/index.css` — изменён

```diff
@@ -7,6 +7,7 @@
   --border: rgba(255, 255, 255, 0.09);
   --primary: #3fa36c;
   --primary-text: #0d1611;
+  --brand: #3fa36c;
   --accent: #d4a359;
   --accent-soft: rgba(212, 163, 89, 0.16);
   --danger: #e06c5f;
@@ -42,6 +43,7 @@
   --border: #e2e2dc;
   --primary: #2e8b57;
   --primary-text: #ffffff;
+  --brand: #226b43;
   --accent: #b88435;
   --accent-soft: #f5ebd8;
   --danger: #c0392b;
@@ -116,7 +118,7 @@ select {
   font-weight: 700;
   font-size: 1rem;
   letter-spacing: 0.01em;
-  color: var(--primary);
+  color: var(--brand);
 }
 
 .public-layout {
@@ -518,10 +520,22 @@ select {
 
 .header__user {
   max-width: 180px;
+  min-height: 44px;
+  padding: 6px 10px;
   overflow: hidden;
   text-overflow: ellipsis;
   white-space: nowrap;
+  font: inherit;
   color: var(--muted);
+  background: transparent;
+  border: 0;
+  border-radius: 8px;
+  cursor: pointer;
+}
+
+.header__user:hover {
+  color: var(--text);
+  background: var(--surface-alt);
 }
 
 .header__nav {
@@ -601,9 +615,9 @@ select {
 .burger__button {
   display: grid;
   gap: 4px;
-  width: 36px;
-  height: 36px;
-  padding: 9px 8px;
+  width: 44px;
+  height: 44px;
+  padding: 14px 11px;
   background: var(--surface);
   border: 1px solid var(--border);
   border-radius: 10px;
@@ -651,8 +665,8 @@ select {
 }
 
 .theme-toggle {
-  width: 36px;
-  height: 36px;
+  width: 44px;
+  height: 44px;
   display: grid;
   place-items: center;
   font-size: 1rem;
@@ -987,8 +1001,8 @@ select {
   padding: 2px 8px;
   font-size: 0.72rem;
   font-weight: 600;
-  color: var(--primary);
-  border: 1px solid var(--primary);
+  color: var(--brand);
+  border: 1px solid var(--brand);
   border-radius: 999px;
 }
 
@@ -1297,57 +1311,6 @@ select {
   width: 100%;
 }
 
-.clock {
-  display: flex;
-  align-items: center;
-  gap: 8px;
-  padding: 8px 12px;
-  font-size: 0.9rem;
-  background: var(--surface);
-  border: 1px solid var(--border);
-  border-radius: 10px;
-}
-
-.clock--active {
-  border-color: var(--accent);
-  box-shadow: inset 0 0 0 1px var(--accent);
-}
-
-.clock--low {
-  border-color: var(--danger);
-  background: var(--danger-bg);
-}
-
-.clock--low .clock__time {
-  color: var(--danger);
-}
-
-.clock__flag {
-  margin-left: 6px;
-  font-size: 0.7rem;
-  font-weight: 600;
-  color: var(--danger);
-}
-
-.clock__swatch {
-  width: 12px;
-  height: 12px;
-  border: 1px solid var(--border);
-  border-radius: 50%;
-  background: var(--board-light);
-}
-
-.clock--b .clock__swatch {
-  background: var(--board-dark);
-}
-
-.clock__time {
-  margin-left: auto;
-  font-size: 1.1rem;
-  font-weight: 700;
-  font-variant-numeric: tabular-nums;
-}
-
 .notice {
   display: grid;
   gap: 10px;
@@ -1478,8 +1441,9 @@ select {
 }
 
 .notation-toggle button {
+  min-height: 44px;
   padding: 3px 10px;
-  font-size: 0.78rem;
+  font-size: 0.875rem;
   color: var(--muted);
   background: transparent;
   border: 0;
@@ -2105,11 +2069,18 @@ select {
   display: inline-flex;
   align-items: center;
   gap: 6px;
+  min-height: 44px;
   font-weight: 600;
   color: var(--text);
   text-decoration: none;
 }
 
+.notification-bell__icon {
+  flex: none;
+  width: 20px;
+  height: 20px;
+}
+
 @media (max-width: 900px) {
 
 .profile-layout {
@@ -2128,14 +2099,22 @@ select {
     padding: 12px 16px;
   }
 
+.header__side {
+    gap: 8px;
+  }
+
 .brand {
     white-space: nowrap;
   }
 
-.header__side {
+.header__left {
     gap: 8px;
   }
 
+.notification-bell__label {
+    display: none;
+  }
+
 .header__user {
     display: none;
   }
@@ -2522,6 +2501,7 @@ select {
   display: inline-flex;
   align-items: center;
   gap: 8px;
+  min-height: 44px;
   font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
   font-variant-numeric: tabular-nums;
   cursor: pointer;
@@ -2557,15 +2537,13 @@ select {
   background: var(--surface);
 }
 
-.clock,
 .player-bar__clock,
 .moves__item {
   font-variant-numeric: tabular-nums;
 }
 
 .game-panel,
-.match-card,
-.match-panel {
+.match-card {
   background: var(--surface);
   border: 1px solid var(--border);
   border-radius: 12px;
```

### `apps/client/src/pages/room-detail/ui/RoomDetailPage.module.css` — новый файл

```diff
@@ -0,0 +1,20 @@
+.headingMeta {
+  display: flex;
+  flex-basis: 100%;
+  flex-wrap: wrap;
+  gap: 4px 16px;
+  font-size: 0.875rem;
+  color: var(--muted);
+  font-variant-numeric: tabular-nums;
+}
+
+.headingMeta strong {
+  color: var(--text);
+  font-weight: 600;
+}
+
+@media (max-width: 520px) {
+  .page {
+    padding: 16px 12px 32px;
+  }
+}
```

### `apps/client/src/features/game/ui/Clock.module.css` — новый файл

```diff
@@ -0,0 +1,75 @@
+.clock {
+  display: flex;
+  align-items: center;
+  gap: 10px;
+  min-height: 44px;
+  padding: 6px 12px;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 10px;
+}
+
+.active {
+  border-color: var(--accent);
+}
+
+.low {
+  border-color: var(--danger);
+  background: var(--danger-bg);
+}
+
+.low .time {
+  color: var(--danger);
+}
+
+.swatch {
+  flex: none;
+  width: 10px;
+  height: 10px;
+  border: 1px solid var(--text);
+  border-radius: 50%;
+}
+
+.swatchWhite {
+  background: var(--text);
+}
+
+.swatchBlack {
+  background: transparent;
+}
+
+.identity {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: baseline;
+  gap: 2px 8px;
+  min-width: 0;
+}
+
+.name {
+  font-size: 0.875rem;
+  font-weight: 600;
+  color: var(--text);
+}
+
+.colorLabel {
+  font-size: 0.875rem;
+  color: var(--muted);
+}
+
+.time {
+  display: inline-flex;
+  align-items: baseline;
+  gap: 6px;
+  margin-left: auto;
+  font-size: 1.1rem;
+  font-weight: 700;
+  font-variant-numeric: tabular-nums;
+  color: var(--text);
+}
+
+.lowFlag {
+  font-size: 0.75rem;
+  font-weight: 600;
+  color: var(--danger);
+}
```


## 2026-12-20 — Слияние и доработка скиллов

Удалены дублирующие скиллы и устаревший гайд; `ponytail-review` слит в `code-review`, в архитектурные скиллы добавлены тесты, WebSockets и Prisma, расширены UX/a11y-правила и браузерный чек-лист.

### `.opencode/skills/backend-architecture/SKILL.md` — изменён

```diff
@@ -105,6 +105,30 @@ find apps/server/src -type f | sort

 Контракты ответа, которые видит клиент, брать из `@chess/shared`. Свой дубль DTO не писать.

+## Тесты
+
+- Jest (`apps/server/jest.config.js`, `testRegex: src/.*\.spec\.ts$`), тест лежит рядом с кодом: `*.spec.ts` рядом с сервисом, агрегатом, value object, DTO, gateway, репозиторием.
+- Домен тестируется без Nest и БД; application — с рукописными fake/in-memory реализациями интерфейсов репозиториев и `IEventBus` (как `FakeGameRepository` и `FakeEventBus` в `game.service.spec.ts`). Новые библиотеки для моков не добавлять.
+- Gateway проверяется с fake socket и fake server (`game.gateway.spec.ts`); репозитории — с объектом-заглушкой `PrismaService` (`prisma-user.repository.spec.ts`).
+- Покрывай один рискованный сценарий, а не всё подряд: инвариант агрегата, граничный ход/время, права доступа, повторная доставка, ошибку на границе, исправленный баг. Тест должен падать при поломке поведения.
+- Проверки: `pnpm --filter @chess/server test` (один файл — `pnpm --filter @chess/server test -- game.service`), `pnpm --filter @chess/server typecheck`, `pnpm lint`. Скрипты `check:contracts` (статическая сверка DTO/событий `@chess/shared`) и `check:auth`/`check:e2e` (нужны запущенный сервер и PostgreSQL) — для интеграционной приёмки.
+
+## WebSockets
+
+- Namespace `/game` обслуживает `GameGateway` в `presentation`; он тонкий: валидирует payload, берёт `userId` из access-токена (`@UseWsAuth`, `@CurrentUser('sub')`), вызывает `GameService` и рассылает `game:state` в комнату `game:<gameId>`. Правила игры и запись в БД остаются в application/domain.
+- Имена событий и payload-типы — только из `WS_EVENTS` и DTO `@chess/shared`; DTO сокета валидируются `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`. Публичный контракт событий описан в `docs/asyncapi.yaml` — меняешь событие, обновляй и его.
+- `game:join` проверяет доступ (`IGameAccessClient`) и всегда отвечает полным `game:state`; после действия состояние получают все в комнате, ошибка (`game:error`) и актуальный `game:state` — только инициатору. `game:ping`/`game:pong` служат для RTT. Завершённые партии рассылаются подпиской на `GameFinishedEvent` в `onModuleInit`.
+- Сервер одноэкземплярный: подписки комнат живут в памяти процесса, без Redis, RabbitMQ и presence. Не добавляй второй gateway, свою шину или хранение партии в сокет-слое.
+- Клиентский сокет и его события — в `entities/game` (подробности в `frontend-fsd`), не дублируй имена событий строками.
+
+## Prisma
+
+- Схема — `apps/server/prisma/schema.prisma`, миграции — `apps/server/prisma/migrations/*`; применённые миграции не редактировать, новое изменение схемы — новая миграция (`pnpm --filter @chess/server prisma:migrate`), на окружении — `prisma:deploy`. После изменения схемы — `pnpm --filter @chess/server prisma:generate`.
+- Таблицы и колонки в snake_case через `@@map`/`@map`; внешних ключей между модулями нет — связь по id проверяет application. Уникальные ограничения и индексы держи под реальные запросы и фильтры.
+- `PrismaService` один, из `SharedModule`; репозитории (`Prisma*Repository`) — только в `infrastructure` и подключаются через `provide: TOKEN, useClass: ...`. В модуле не должно быть in-memory или «сырых» дублей репозитория; новый репозиторий — только когда правда нужна новая реализация интерфейса домена.
+- Репозиторий переводит строки БД в доменные агрегаты/entity/VO и обратно; JSON-поля (`moves` и т.п.) разбирай и валидируй на границе. Несколько связанных записей меняй в транзакции; массовые операции — без N+1 и запроса на каждый элемент.
+- Секреты и `DATABASE_URL` — только из env (`assertRequiredEnv`). В тестах репозиториев подменяй `PrismaService` простым объектом с `jest.fn()`, без реальной БД.
+
 ## KISS, YAGNI, DRY

 - Один сценарий — методы на существующем сервисе. Новый сервис, шина, фабрика или базовый класс — только если без этого дублируется уже написанное.
```

### `.opencode/skills/code-review/SKILL.md` — изменён

```diff
@@ -1,20 +1,28 @@
 ---
 name: code-review
 description: >-
-  Ревью изменений по двум осям: стандарты репозитория (слои, имена, AGENTS.md,
-  скиллы проекта) и соответствие спекам (functionality.md, roadmap.md, задача).
-  Use after implementing a change or when the user asks to review a diff/PR.
+  Ревью изменений по стандартам репозитория, спекам и эксплуатационным рискам:
+  логика, безопасность, нагрузка, тесты, скорость и лишний код. Use after
+  implementing a change or when the user asks to review a diff/PR, «review this»,
+  «code review», «review the last commit», «is this over-engineered», /code-review.
 ---

 # Code review

-Ревью не заменяет тесты и не сводится к стилю. Две оси обязательны.
+Ревью не заменяет тесты и не сводится к стилю. Это отчёт для пользователя: сначала
+проверь факты, потом перечисляй находки.

 ## Подготовка

 1. Прочитай `AGENTS.md`, скиллы затронутых частей и документы проекта.
-2. Получи полный diff: `git diff` и список новых файлов.
+2. Получи полный diff: `git diff` и список новых файлов. Если пользователь назвал
+   ветку, PR или коммит — смотри его; иначе незакоммиченные изменения, а если их
+   нет — последний коммит.
 3. Найди спецификацию: требование задачи, `functionality.md`, `roadmap.md`.
+4. Прочитай код вокруг diff: вызывающих изменённых функций, вызываемые функции,
+   тесты, README. Проследи поток данных от входа до записи/ответа.
+5. Оцени ожидаемую нагрузку (README, деплой, сценарий использования) и проверяй
+   масштаб относительно неё.

 ## Ось 1 — стандарты репозитория

@@ -29,8 +37,60 @@ description: >-
 - Поведение на граничных случаях совпадает с описанием.
 - Тесты проверяют требуемое поведение, а не детали реализации.

+## Ось 3 — качество и риски изменения
+
+Проверяй по порядку важности: корректность → безопасность → нагрузка → тесты →
+скорость → лишний код.
+
+- **Логика:** неверный результат, падение, граничные случаи (пусто, ноль, последний
+  элемент, округление, часовые пояса), сломанный вызов после смены сигнатуры или
+  поведения. При изменении контракта грепни всех вызывающих. Если баг исправлен в
+  одном месте, а общая функция осталась сломанной — это находка.
+- **Риски:** инъекции, слабая случайность, секреты, отсутствие проверки
+  пользовательского ввода, потеря данных (проглоченные ошибки, неверный порядок
+  записей, отсутствие транзакции). Валидация на границе доверия обязательна.
+- **Нагрузка:** гонки check-then-write, работа, повторяемая каждым процессом,
+  растущие списки/память, запрос на каждый элемент, O(n²) на больших данных,
+  состояние процесса там, где нужно общее. Не считай проблемой то, что укладывается
+  в реальную нагрузку проекта.
+- **Тесты:** у рискованной новой логики (ветка, парсер, деньги, безопасность,
+  запись данных, исправление бага) есть один тест, который упадёт при поломке.
+- **Скорость:** только заметные замедления; мелкие оптимизации — в «мелочи».
+- **Лишний код:** удалить мёртвое и спекулятивное; переиспользовать существующий
+  хелпер из репозитория; взять stdlib/платформу вместо новой зависимости; убрать
+  абстракцию с одной реализацией и конфиг, который никто не задаёт; слить
+  почти-копии, которые меняются вместе; разделить функцию, делающую несколько
+  несвязанных работ (по смыслу, не по числу строк).
+- `shortcut:` (или старый `ponytail:`) с названным ограничением — осознанное
+  решение, а не находка, пока нагрузка не перешла границу.
+
+## Формат и доказательства
+
+- У каждой находки есть конкретный случай: «такой-то вход/ситуация → неверный
+  результат». Нет случая — нет находки.
+- Перечитай строки и подтверди: вызывающий существует, значение действительно
+  может быть пустым, код действительно не используется. Не пиши «стиль вкуса» и
+  «возможно, стоит».
+- Предлагай минимальное исправление; удаление кода предпочтительнее добавления.
+- Не добавляй слои, фреймворки и конфиг, без которых задача решается.
+- Сначала блокирующие проблемы с путями и строками, потом замечания, потом мелочи,
+  потом что проверено. Не предлагай правки без доказательства; разногласия решай
+  через факты и тесты, а не через авторитет.
+
 ## Формат ответа

-Сначала блокирующие проблемы с путями и строками, потом замечания, потом что
-проверено. Не предлагай правки без доказательства; разногласия решай через
-факты и тесты, а не через авторитет.
+Начни с `Что меняет изменение:` — 2–3 предложения. Дальше находки по группам
+(пустые группы пропускай), сквозная нумерация:
+
+1. **Короткое название** (`path/file.ts:40-52`)
+   - **Что это:** что делает код.
+   - **Проблема:** конкретный сценарий поломки.
+   - **Исправление:** минимальный фикс.
+   - **Если не исправить:** что теряет пользователь/проект.
+
+Группы: **Блокирующие** (баг, безопасность, потеря данных, ломается на ожидаемой
+нагрузке), **Замечания** (риск без теста, заметная медлительность, дублирование,
+лишняя абстракция), **Мелочи** (мелкие ускорения, короткая запись). Если всё
+чисто — `Замечаний нет. Можно мержить.` и одна строка, что проверил. В конце:
+`Вердикт: ...`; при находках — `Не проверено: ...`, если что-то важное не удалось
+проверить.
```

### `.opencode/skills/codebase-design/SKILL.md` — удалён

```diff
@@ -1,27 +0,0 @@
----
-name: codebase-design
-description: >-
-  Словарь deep modules для проектирования кода: интерфейс, реализация, сокрытие
-  информации, границы и тестируемость. Use when choosing where code belongs,
-  defining a module boundary, or deciding whether an abstraction is worth it.
----
-
-# Codebase design
-
-Модуль делится на интерфейс (что знают вызывающие) и реализацию (что скрыто).
-Хороший модуль — глубокий: маленький интерфейс, много спрятанной логики.
-
-## Проверка перед изменением
-
-1. Что именно вызывающие должны знать? Зафиксируй минимальный контракт.
-2. Что можно спрятать внутри? Всё, что не нужно вне модуля, — приватное.
-3. Где проходит граница? Зависимости идут вниз; соседние модули — через
-   публичный баррель или интерфейс, а не через внутренние файлы.
-4. Как тестировать? Через публичный контракт, подменяя только внешние зависимости.
-5. Оправдана ли новая абстракция? Если её использует один вызов — не создавай.
-
-## Правила
-
-- Шallow module (больше интерфейс, чем логики) — повод объединить или удалить.
-- Имя модуля говорит о поведении, а не о механизме.
-- Новый слой или адаптер добавляй только когда есть реальная точка замены.
```

### `.opencode/skills/frontend-fsd/SKILL.md` — изменён

```diff
@@ -94,7 +94,8 @@ find apps/client/src -type f | sort
 - Данные с сервера — TanStack Query: комнаты, пользователь, партия. Ключ — массив `['rooms']`, `['room', id]`, `['game', id]`. После мутации инвалидировать этот ключ, копию в стор не класть.
 - Zustand — только то, чего нет на сервере: выбранная клетка, ориентация доски, открытая модалка. Один маленький стор на фичу, не глобальный `useStore` на всё приложение.
 - Формы — React Hook Form. Разметку полей и `handleSubmit` держать в фиче. Схема валидации второй библиотекой не нужна, пока хватает правил RHF.
-- Живая партия идёт по Socket.IO (`WS_EVENTS` из `@chess/shared`). Событие `game:state` пишет ответ в кэш Query `['game', id]`. Ход не хранить отдельно в Zustand.
+- Живая партия идёт по Socket.IO: `entities/game/api/socket.ts` подключается к namespace `/game`, передаёт access-токен в `auth` и при `VITE_MOCK=true` отдаёт локальный mock-сокет. Имена событий и payload-типы — только из `WS_EVENTS`/DTO `@chess/shared`.
+- Подключение, `game:join` с последним `lastPly`, `game:ping` раз в 5 секунд, `game:state`, `game:error` и отключение при unmount живут в `entities/game/model/use-game.ts`; `game:state` пишет полное состояние в Query-кэш `['game', id]`, ход не хранить отдельно в Zustand.

 ## API

```

### `.opencode/skills/ponytail-review/SKILL.md` — удалён

```diff
@@ -1,101 +0,0 @@
----
-name: ponytail-review
-description: >
-  Quality review of a change: is the logic right, is it safe, does it hold
-  under real load, is risky code tested, is it fast enough, and is every line
-  needed. Reads the connected code, not only the diff. Each finding is
-  explained in plain English. Use for "review this", "code review", "review
-  the last commit", "review my PR", "is this over-engineered", /ponytail-review.
----
-
-Review a change like the senior developer who will be paged when it breaks.
-Order of importance: correct, safe, holds under load, tested, fast, lean.
-Lean still matters: every extra line must be read, tested and fixed later.
-This is a report the user asked for, so give it in full.
-
-## 1. Understand first
-
-- Review what the user names: uncommitted or staged changes, a branch, a PR
-  link, or files. Nothing named: the uncommitted changes, or the last commit
-  if there are none.
-- Read the diff, then the code it touches: callers of every changed function,
-  the functions it calls, the tests, the README.
-- Trace the real flow: where data comes in, what is stored, what goes out.
-- A change can break code it does not touch. When a signature, return value
-  or behavior changes, grep every caller.
-- Find the expected load in the repo (README, deploy config): one person
-  running a script, or many users and processes at once. Judge scale against
-  that, and say which load you assumed.
-
-## 2. Look for
-
-1. **Bug:** wrong result, crash, missed edge case (empty, zero, last item,
-   rounding, time zones), a caller broken by the change, a fix applied in one
-   caller while the shared function stays broken.
-2. **Risk:** security holes (injection, weak randomness, secrets, missing
-   checks on input from users), data loss (errors swallowed, writes in the
-   wrong order, no transaction).
-3. **Scale:** fine for one user, wrong for many: check-then-write races, the
-   same work done by every process, memory or lists that only grow, a query
-   per item, O(n^2) on big input, per-process state that must be shared.
-4. **Missing test:** risky new logic (a branch, a parser, money, security,
-   data writes, a bug fix) with no test that fails when it breaks. One good
-   test, not coverage.
-5. **Speed:** big slowdowns are problems. Small wins (work repeated in a hot
-   loop) are suggestions; some software counts every millisecond.
-6. **Lean:** code that should not exist or should be smaller.
-   - delete: dead code, unused options, speculative features
-   - reuse: the repo already has this helper (name the path)
-   - stdlib / native: the standard library or platform already does it; a
-     new dependency for a few lines
-   - yagni: abstraction with one implementation, config nobody sets
-   - merge: near-copies that must change together
-   - split: one function doing several unrelated jobs, so it is hard to read
-     or test. Split by job, never by line count, and never into helpers that
-     exist only to make a function shorter.
-
-## 3. Check before you report
-
-- Every finding needs a concrete case: "this input or situation leads to this
-  wrong result". No case, no finding.
-- Re-read the lines and confirm: the caller exists, the value can really be
-  empty, the code really is unused.
-- A shortcut marked with a `shortcut:` (or older `ponytail:`) comment that names its limit is a
-  decision, not a finding, unless the expected load already crosses it.
-- Propose the smallest fix that works. Prefer fixes that delete code. Never
-  add layers, frameworks or config the problem does not need.
-- No style taste, no "consider", no vague worries.
-
-## 4. Output
-
-Very simple English: short sentences, everyday words. Explain a technical
-term the first time you use it. The reader may never have seen this code.
-
-Start with `What this change does:` in two or three sentences.
-
-Then the findings in three groups, skip empty groups:
-- **Must fix:** bug, security, data loss, breaks at the expected load.
-- **Should fix:** risky code without a test, real slowness, duplication, a
-  function that mixes jobs, code that should not exist.
-- **Nice to have:** small speed-ups, shorter forms.
-
-Number findings across all groups, so the user can say "fix 2 and 5".
-Every finding has all four parts, each one or two short sentences:
-
-2. **Orders land on the wrong day** (`billing/close_day.py:L40-52`)
-   - **What this is:** At midnight this job closes the day and bills all orders of that day.
-   - **Problem:** It takes "today" from the server clock, which runs in UTC. An order placed
-     at 00:30 in Berlin is billed on the day before.
-   - **Fix:** Compute the day once in the shop's time zone:
-     `datetime.now(ZoneInfo("Europe/Berlin")).date()`. One line, nothing else changes.
-   - **If we skip it:** Late orders show the wrong date, and accounting fixes them by hand.
-
-End with:
-- `Verdict: Ship.` or `Verdict: fix 1 and 3 first.`
-- `Lean: -<N> lines possible.` when lean findings exist.
-- `Not checked:` one line, if something mattered and you could not check it.
-
-Nothing found: `What this change does:`, then `Looks good. Ship.` and one line
-on what you checked.
-
-Lists findings, changes no code.
```

### `.opencode/skills/ui-system-and-a11y/SKILL.md` — изменён

```diff
@@ -1,21 +1,39 @@
 ---
 name: ui-system-and-a11y
 description: >-
-  Обеспечивает единую дизайн-систему 60-30-10, CSS Modules и доступность (a11y)
-  в apps/client. Use when styling pages, building dropdowns, modals, forms, or
-  interactive controls in apps/client.
+  Обеспечивает единую дизайн-систему 60-30-10, CSS Modules, проектные UX-правила
+  и доступность (a11y) в apps/client. Use when styling pages, building dropdowns,
+  modals, forms, or interactive controls in apps/client, or when checking UI in the
+  browser before completion.
 ---

 # UI System & Accessibility

 Палитра 60-30-10, токены `:root`, CSS Modules и `tabular-nums` описаны в `DESIGN.md` и `frontend-fsd`; здесь не дублируются. `data-mode` не заводить.

-1. **Интерактивные паттерны**: не используй нативные `<details>` для меню. Дропдауны и модалки закрываются по `Escape` и клику вне, имеют `aria-expanded` и возвращают фокус на триггер.
-2. **Живые статусы**: объявляй шах, результат партии и ошибки форм через `aria-live="polite"` или `role="alert"`.
-3. **Подтверждения**: показывай панель подтверждения только после действия пользователя, не постоянно.
+## Проектные UX-правила
+
+1. **Мир «Клубный стол»**: тёмная тема по умолчанию, светлая — через `data-theme="light"`; цвета доски не выходят за её границы; акценты (`--primary`, `--accent`, семантика) занимают до 10% площади и обозначают состояние, а не декор. Без градиентного текста, свечения, мигания и вложенных карточек.
+2. **Интерактивные паттерны**: не используй нативные `<details>` для меню. Дропдауны и модалки закрываются по `Escape` и клику вне, имеют `aria-expanded` и возвращают фокус на триггер.
+3. **Живые статусы**: объявляй шах, результат партии и ошибки форм через `aria-live="polite"` или `role="alert"`. Статус, ожидающий ответа игрока, остаётся видимым до ответа и не мигает.
+4. **Подтверждения**: показывай панель подтверждения только после действия пользователя, не постоянно. Опасное действие (сдача, удаление) визуально отделено от обычных.
+5. **Управление**: все действия доступны с клавиатуры, у иконочных кнопок есть `aria-label`, цель нажатия — не меньше 44×44 px, `:focus-visible` виден, disabled-состояние не единственный признак ошибки.
+6. **Тексты и числа**: пользовательские строки — только из `shared/i18n` (RU/EN), без хардкода; часы, коды, счётчики и номера ходов — `tabular-nums`; подписи и состояния говорят на языке игрока, а не разработчика.
+7. **Состояния**: у запроса и формы явно обработаны loading, error и empty; ошибка объясняет, что делать дальше, и не теряет введённые данные.
+
+## Браузерный чек-лист перед завершением
+
+Автотесты браузера и скриншот-матрицу не заводим (новые зависимости не нужны). Для UI-правок коротко проверь в браузере (`pnpm --filter @chess/client dev` или `dev:mock`; для редизайнов доступен `impeccable shot`/`detect`):
+
+- [ ] Ключевой сценарий проходит на десктопе (~1440×900) и мобильном (~390×844), без горизонтального скролла и перекрытий шапки/контента.
+- [ ] Экран проверен в тёмной и светлой темах; контраст текста и состояний не теряется.
+- [ ] Клавиатура: Tab/Shift+Tab, Enter/Space, Escape; фокус видим и возвращается после закрытия меню/модалки.
+- [ ] В консоли нет ошибок; loading/error/empty и длинный текст не ломают вёрстку.
+- [ ] Интерактивные элементы озвучены (`aria-label`, `aria-expanded`, `aria-live`/`role="alert"` где нужно), подтверждения появляются только по действию.

 ## Чек-лист перед завершением

 - [ ] Дропдауны/модалки закрываются по `Escape` и клику вне, без `<details>`?
 - [ ] Важные изменения объявлены через `aria-live`/`role="alert"`?
-- [ ] Панель подтверждения появляется только по тригеру?
+- [ ] Панель подтверждения появляется только по триггеру?
+- [ ] Пройден браузерный чек-лист для затронутого экрана (если UI менялся)?
```

### `install-skills.md` — удалён

````diff
@@ -1,157 +0,0 @@
-# Установка навыков OpenCode
-
-Гайд по установке всех скиллов, которые сейчас доступны в этой сессии. Отдельной команды `npm install` для них нет: OpenCode автоматически находит `SKILL.md` в известных каталогах.
-
-Проверено для **OpenCode V2**. Полная документация: <https://opencode.ai/v2/docs/skills>.
-
----
-
-## Что сейчас доступно
-
-### Переносимые скиллы проекта
-
-Они лежат в `.opencode/skills/` этого репозитория — всего 14 штук:
-
-| ID | Назначение |
-|---|---|
-| `brainstorming` | обязателен перед творческой работой: уточнить задачу, выбрать подход, написать design doc |
-| `code-review` | ревью изменений с двух осей: стандарты репозитория и соответствие спекам |
-| `codebase-design` | словарь deep modules: интерфейсы, границы, тестируемость |
-| `dispatching-parallel-agents` | распараллеливание независимых задач через subagent |
-| `finance-tracker-architecture` | архитектура именно этого проекта: слои, деньги/даты, SQL, миграции |
-| `graphify` | запросы к графу кода в `graphify-out/`, навигация и объяснения |
-| `impeccable` | дизайн и UX-полировка: shape/critique/audit/polish/layout и др. |
-| `receiving-code-review` | технически строгая реакция на ревью вместо слепого согласия |
-| `subagent-driven-development` | выполнение плана: задача → реализация → ревью |
-| `systematic-debugging` | поиск корневой причины бага/теста перед исправлением |
-| `tdd` | test-driven development, red-green-refactor |
-| `verification-before-completion` | доказательства до утверждения «готово/проходит» |
-| `writing-for-agents` | написание и правка SKILL.md, AGENTS.md, CLAUDE.md |
-| `writing-plans` | превращение спеки в план с задачами и проверками |
-
-### Встроенные скиллы
-
-Они поставляются вместе с OpenCode и **не копируются**:
-
-- `opencode` — всё об самом OpenCode: конфиг, CLI, MCP, плагины, SDK, V1→V2;
-- `report` — публикация issue об OpenCode через GitHub CLI.
-
-Если вы видите только 14 из списка выше — это нормально: `opencode` и `report` уже загружены движком.
-
----
-
-## Вариант 1. Подключить без копирования (рекомендуется)
-
-Добавьте путь к каталогу скиллов в глобальный конфиг OpenCode.
-
-**Windows:** `~\.config\opencode\opencode.jsonc`
-**macOS/Linux:** `~/.config/opencode/opencode.jsonc`
-
-```jsonc
-{
-  "$schema": "https://opencode.ai/config.json",
-  "skills": [
-    "D:/programming/projects/finance tracker/.opencode/skills"
-  ]
-}
-```
-
-Пути с пробелами допустимы. Можно указать несколько каталогов — массивы `skills` из всех найденных конфигов объединяются.
-
-После изменения перезапустите сервис:
-
-```bash
-opencode service restart
-opencode service status
-```
-
----
-
-## Вариант 2. Скопировать в другой проект
-
-Скиллы подхватываются автоматически из `.opencode/skills` целевого проекта.
-
-```powershell
-$src = "D:\programming\projects\finance tracker\.opencode\skills"
-$dst = "D:\programming\projects\my-app\.opencode\skills"
-
-New-Item -ItemType Directory -Force $dst | Out-Null
-
-Get-ChildItem $src -Directory |
-  Where-Object { $_.Name -ne 'finance-tracker-architecture' } |
-  ForEach-Object { Copy-Item $_.FullName -Destination $dst -Recurse -Force }
-```
-
-`finance-tracker-architecture` исключён намеренно: он описывает структуру и правила именно этого репозитория. Если копируете скиллы **внутрь этого же проекта**, уберите `Where-Object` — скопируются все 14.
-
-Для macOS/Linux:
-
-```bash
-SRC="$HOME/Programming/finance tracker/.opencode/skills"
-DST="$HOME/Programming/my-app/.opencode/skills"
-mkdir -p "$DST"
-for d in "$SRC"/*/; do
-  name=$(basename "$d")
-  [ "$name" = "finance-tracker-architecture" ] && continue
-  cp -R "$d" "$DST/"
-done
-```
-
----
-
-## Вариант 3. Глобально для всех проектов
-
-```powershell
-$src = "D:\programming\projects\finance tracker\.opencode\skills"
-$dst = Join-Path $HOME ".config\opencode\skills"
-
-New-Item -ItemType Directory -Force $dst | Out-Null
-
-Get-ChildItem $src -Directory |
-  Where-Object { $_.Name -ne 'finance-tracker-architecture' } |
-  ForEach-Object { Copy-Item $_.FullName -Destination $dst -Recurse -Force }
-```
-
-Системный уровень (для всех пользователей Windows) — `%ProgramData%\opencode\skills`; изменения требуют прав администратора. На macOS — `/Library/Application Support/opencode/skills`, на Linux — `/etc/opencode/skills`.
-
----
-
-## Важные зависимости
-
-- `graphify` ожидает установленный CLI `graphify` и актуальный `graphify-out/graph.json`. В другом проекте без графа скилл будет бесполезен.
-- `impeccable` содержит собственные скрипты в своей папке; при первом запуске 일부 утилиты могут скачаться. Он также читает `PRODUCT.md` и `DESIGN.md` целевого проекта.
-- `finance-tracker-architecture` опирается на `requirements.md`, `README.md` и структуру `src/` этого репозитория.
-- Остальные скиллы — Markdown + папки `references/`/`scripts/`, дополнительных npm-пакетов не требуют.
-
----
-
-## Как проверить установку
-
-1. Перезапустите OpenCode (`opencode service restart`).
-2. Начните сессию в проекте, куда скопировали скиллы.
-3. Напишите в промпте `@brainstorming` или попросите агента загрузить `skill` с нужным ID.
-4. Если содержимое `SKILL.md` появилось в контексте — установка работает.
-
-IDs берутся из имени папки, а не из поля `name` в frontmatter. Например, папка `writing-plans/` даёт ID `writing-plans`; регистр важен.
-
----
-
-## Устранение проблем
-
-| Симптом | Причина и решение |
-|---|---|
-| Скилл не предлагается модели | Нет поля `description` во frontmatter или стоит `opencode/autoinvoke: false` |
-| Скилл Loading fails | Файл должен быть либо `<id>.md` в корне источника, либо `SKILL.md` в папке `<id>/` |
-| Загрузилась старая версия | Другой источник с тем же ID имеет более высокий приоритет; проверьте `.opencode/skills` проекта и глобальный каталог |
-| Скилл заблокирован | Проверьте `permissions` с `action: "skill"` в `opencode.jsonc` |
-| Изменения не подхватились | `opencode service restart`, затем новая сессия |
-
-Порядок приоритета: built-in → `.claude/skills` → `.agents/skills` → `~/.config/opencode/skills` → `.opencode/skills` проекта → явно указанные в конфиге `skills`. Побеждает последний источник, определивший тот же ID.
-
----
-
-## Ссылки
-
-- Skills guide: <https://opencode.ai/v2/docs/skills>
-- Config guide: <https://opencode.ai/v2/docs/config>
-- Troubleshooting: <https://opencode.ai/v2/docs/troubleshooting>
````


## 2026-12-20 — Чистка набора скиллов

Удалены чужие и дублирующие скиллы; `react-component-craft` слит в `frontend-fsd` (правила уже были в `frontend-fsd`, в description добавлен триггер на React-компоненты и хуки).

Проверки: frontmatter всех 23 оставшихся скиллов валиден, ссылок на удалённые скиллы вне истории нет, `git diff --check` без замечаний. Код не менялся.


### `.opencode/skills/finance-tracker-architecture/SKILL.md` — удалён

```diff
@@ -1,35 +0,0 @@
----
-name: finance-tracker-architecture
-description: >-
-  Архитектура репозитория finance tracker: слои, деньги и даты, SQL, миграции.
-  Применяется только в репозитории finance tracker (requirements.md, README.md,
-  src/); в других проектах скилл неактивен и его правила не применяются.
----
-
-# Finance tracker architecture
-
-Скилл привязан к конкретному репозиторию. Если текущий проект — не finance
-tracker, не применяй эти правила и не переноси его структуру в этот проект.
-
-## Признаки репозитория
-
-Есть `requirements.md`, `README.md` с описанием finance tracker и каталог `src/`
-с уже существующими слоями. Если признаков нет — скилл неактивен.
-
-## Правила внутри репозитория
-
-1. Слои: прочитай `AGENTS.md` и текущую структуру `src/`, затем размещай код
-   только в существующем слое.
-2. Деньги: точные суммы — в минимальных единицах или Decimal; для расчётов не
-   используй float; валюта — явное поле, а не часть строки вывода.
-3. Даты: храни UTC, показывай в часовом поясе пользователя; границы периода
-   проверяй на входе.
-4. SQL: запросы параметризованы, связанные записи меняются в транзакции,
-   индексы соответствуют фильтрам, N+1 устраняется до слияния.
-5. Миграции: обратимые, без разрушения данных без резервной копии; новая
-   миграция — отдельный файл и проверка на тестовых данных.
-
-## Проверка
-
-Перед завершением сверь слой, типы денег и дат, SQL и миграции с
-`requirements.md` и запусти тесты проекта.
```

### `.opencode/skills/ponytail-gain/SKILL.md` — удалён

```diff
@@ -1,52 +0,0 @@
----
-name: ponytail-gain
-description: >
-  Show ponytail's measured savings (code, cost, speed) from the benchmark.
-  One-shot display. Use for /ponytail-gain, "what does ponytail save",
-  "ponytail impact".
----
-
-# Ponytail Gain
-
-Display this scoreboard when invoked. One-shot: do NOT change mode, write flag
-files, or persist anything.
-
-The figures are the published agentic benchmark of Ponytail 5: headless Claude
-Code (Opus 5.5, default effort) on 39 tasks (feature tickets in a real FastAPI +
-React repo, bug fixes, security and privacy cases, small apps), 5 runs each,
-against the same agent without the skill. 18 of the tasks have hidden checks
-for correctness and safety. Each figure is the geometric mean of the per-task
-medians. They are measured, not computed from the current repo.
-Source: `benchmarks/results/2026-10-07-agentic.md` and the README.
-
-## Scoreboard
-
-Render plain ASCII bars. The bar length shows ponytail as a share of the
-no-skill baseline; the label carries the exact figure:
-
-```
-  ponytail gain           benchmark · 39 tasks × 5 runs · Opus 5.5
-
-  no-skill        ████████████████████  100%
-  Lines of code   █████████···········   47%   ▼ 53%
-  Output tokens   ███████████·········   55%   ▼ 45%
-  Cost            ███████████████·····   74%   ▼ 26%
-  Time            ████████████········   59%   ▼ 41%
-  Hidden checks passed   97%  (no-skill 96%)
-  Tests where the logic needs one   98%  (no-skill 68%)
-
-  This repo:  /ponytail-debt  (shortcuts you deferred)
-              /ponytail-audit (what's still cuttable)
-```
-
-## Honesty boundary
-
-These are benchmark averages, not this repo. NEVER print a per-repo savings
-number ("you saved X lines/tokens here"): the unbuilt version was never
-written, so there is no real baseline to subtract from in a live repo. The
-only real per-repo figures come from `/ponytail-debt` (a counted ledger), and
-this card points there instead of inventing one.
-
-## Boundaries
-
-One-shot display. Edits nothing, changes no mode.
```

### `.opencode/skills/ponytail-help/SKILL.md` — удалён

```diff
@@ -1,76 +0,0 @@
----
-name: ponytail-help
-description: >
-  Quick reference for ponytail levels, skills and commands. One-shot display.
-  Use for /ponytail-help, "ponytail help", "how do I use ponytail".
----
-
-# Ponytail Help
-
-Display this reference card when invoked. One-shot, do NOT change mode,
-write flag files, or persist anything.
-
-## Levels
-
-| Level | Trigger | What change |
-|-------|---------|-------------|
-| **Lite** | `/ponytail lite` | Build what was asked, name the smaller option in one line. |
-| **Full** | `/ponytail` | The smallest complete change, a check where the logic needs one, and a reply that names what was skipped and any risk. Default. |
-| **Ultra** | `/ponytail ultra` | Also questions the request and pushes back before building. |
-
-Level sticks until changed or session end.
-
-## Skills
-
-| Skill | Trigger | What it does |
-|-------|---------|--------------|
-| **ponytail** | `/ponytail` | Lazy mode itself: least new code, clear replies that name skipped work and risks. |
-| **ponytail-review** | `/ponytail-review` | Quality review of a diff: bugs, security, load, missing tests, speed, what to cut. Each finding says what goes wrong and how to fix it. |
-| **ponytail-audit** | `/ponytail-audit` | The same quality review for the whole repo, ranked. |
-| **ponytail-debt** | `/ponytail-debt` | Harvest `shortcut:` comments into a tracked ledger. |
-| **ponytail-gain** | `/ponytail-gain` | Measured-impact scoreboard: less code, less cost, more speed. |
-| **ponytail-help** | `/ponytail-help` | This card. |
-
-In Codex CLI and the IDE extension, invoke skills with `$ponytail:ponytail`,
-`$ponytail:ponytail-review`, or `$ponytail:ponytail-help`. Claude Code and OpenCode use the
-slash-command forms above (OpenCode ships all six as slash commands).
-
-## Deactivate
-
-Say "stop ponytail" or "normal mode". Resume anytime with `/ponytail`.
-`/ponytail off` also works.
-
-## Band (Claude Code)
-
-`/ponytail band` hides the band above the prompt, the same command brings it back.
-`/ponytail band on` and `/ponytail band off` set it directly. The level stays.
-`/ponytail band import` adds your past Claude Code sessions (cost, agent time, tokens) to the board.
-
-## Configure Default Mode
-
-Default mode = `full`, auto-active every session. Change it:
-
-**Environment variable** (highest priority):
-```bash
-export PONYTAIL_DEFAULT_MODE=ultra
-```
-
-**Config file** (`~/.config/ponytail/config.json`, Windows: `%APPDATA%\ponytail\config.json`):
-```json
-{ "defaultMode": "lite" }
-```
-
-Set `"off"` to disable auto-activation on session start, activate manually
-with `/ponytail` when wanted.
-
-Resolution: env var > config file > `full`.
-
-## Update
-
-Enable auto-update once: open `/plugin`, go to Marketplaces, pick ponytail, Enable auto-update. Claude Code then pulls new versions at startup (run `/reload-plugins` when it prompts). Manual refresh: `/plugin marketplace update ponytail` then `/reload-plugins`.
-
-If `/plugin` is not recognized, your Claude Code is out of date. Update it (`npm install -g @anthropic-ai/claude-code@latest`, or `brew upgrade claude-code`) and restart. Other hosts use their own update flow.
-
-## More
-
-Full docs + examples: https://github.com/DietrichGebert/ponytail
```

### `.opencode/skills/react-component-craft/SKILL.md` — удалён

```diff
@@ -1,14 +0,0 @@
----
-name: react-component-craft
-description: >-
-  Держит React-компоненты в apps/client маленькими, плоскими и переиспользуемыми:
-  разделение ui/ и model/, запрет хардкода строк и вложенных тернарников,
-  обязательные состояния loading/error/empty. Use when creating or editing any
-  React component or hook in apps/client.
----
-
-# React Component Craft
-
-Правила декомпозиции, разделения `ui/` и `model/`, переиспользования, плоского JSX, i18n и состояний `loading`/`error`/`empty` зафиксированы в `frontend-fsd`, раздел «Чистота кода и UI/UX». Читай их оттуда, здесь не дублируй.
-
-Детали: `DESIGN.md` (палитра), `ui-system-and-a11y` (доступность), `frontend-perf-guard` (производительность).
```

### `.opencode/skills/frontend-fsd/SKILL.md` — изменён

```diff
@@ -3,9 +3,9 @@ name: frontend-fsd
 description: >-
   Собирает React-клиент Chess Application упрощенным FSD и ведёт серверное
   состояние через TanStack Query, клиентское через Zustand, формы через React
-  Hook Form. Use when editing apps/client, adding a page, a form, a board, or
-  when the user mentions frontend, React, FSD, React Query, Zustand, or React
-  Hook Form.
+  Hook Form. Use when editing apps/client, creating or editing a React component
+  or hook, adding a page, a form, a board, or when the user mentions frontend,
+  React, FSD, React Query, Zustand, or React Hook Form.
 ---
 
 # Frontend
@@ -118,4 +118,4 @@ Access-токен слать в `Authorization`. Refresh остаётся cookie
 - **Состояния:** каждый блок с запросом явно обрабатывает `loading`, `error` (с повтором) и `empty`.
 - **Структура:** сверь всё дерево `apps/client/src`, направления импортов FSD, баррели `index.ts` и лимит 7 файлов в каталоге без индекса. Полный чек-лист — в `changes-log`.
 
-Детали: `DESIGN.md`, `react-component-craft`, `ui-system-and-a11y`, `frontend-perf-guard`.
+Детали: `DESIGN.md`, `ui-system-and-a11y`, `frontend-perf-guard`.
```

## 2026-12-20 — Синхронизация документации с кодом

Обновлены `STATUS.md`, `README.md`, `kursach/README.md`, `docs/asyncapi.yaml` и `docs/owasp-checklist.md` под фактическое состояние ветки `kursach`: описаны реализованные модули и клиент, сняты устаревшие пункты про Redis/отсутствие доски/приглашений, уточнены события сокета и ограничения, отмечены оставшиеся лимиты realtime. Код не менялся.

Проверки: `docs/asyncapi.yaml` парсится как YAML (14 сообщений), `pnpm lint` без ошибок, typecheck всех трёх пакетов без ошибок, тесты: клиент 23/23, сервер 188/188.

### `README.md` — изменён

```diff
@@ -1,79 +1,65 @@
-# Chess Monorepo ♟️
+# Chess Application
 
-Полноценный production-ready монорепозиторий для шахматного приложения на базе **pnpm workspaces** и **Turborepo**.
+Шахматная платформа в монорепозитории pnpm + Turborepo. Текущая ветка — `kursach` (урезанная версия от `diplom`: без рейтинга, бота, анализа и задач; подробности — в [`kursach/README.md`](kursach/README.md)).
 
-## 📁 Структура монорепозитория
+## Стек
+
+- **Клиент:** React 19, Vite, TypeScript, React Router, TanStack Query, Zustand, React Hook Form; FSD-структура (`app / pages / features / entities / shared`), CSS Modules, ru/en локали, тёмная и светлая темы.
+- **Сервер:** NestJS 11, Express, Socket.IO, Prisma + PostgreSQL, Swagger на `/api/docs`, in-process шина событий.
+- **Общие контракты:** `packages/shared` (`@chess/shared`) — DTO, типы и имена WebSocket-событий.
+- **Инфраструктура:** `docker-compose.yml` с Postgres, Mailpit и pgAdmin; Redis и RabbitMQ не используются.
+
+## Структура
 
 ```text
-chess-kursach/
-├── apps/
-│   ├── client/                  # Frontend: React 19 + Vite + TypeScript
-│   │   ├── src/
-│   │   │   ├── App.tsx          # Демо-компонент, потребляющий контракты и API
-│   │   │   ├── index.css
-│   │   │   ├── main.tsx
-│   │   │   └── vite-env.d.ts
-│   │   ├── index.html
-│   │   ├── package.json
-│   │   ├── tsconfig.json
-│   │   ├── tsconfig.node.json
-│   │   └── vite.config.ts       # Настроен proxy /api -> http://localhost:3000 и алиасы к @chess/shared
-│   │
-│   └── server/                  # Backend: NestJS 11 + Express + TypeScript
-│       ├── src/
-│       │   ├── app.controller.ts
-│       │   ├── app.module.ts
-│       │   ├── app.service.ts
-│       │   └── main.ts          # Запуск на порту 3000 (CORS включен)
-│       ├── nest-cli.json
-│       ├── package.json
-│       ├── tsconfig.build.json
-│       └── tsconfig.json
-│
-├── packages/
-│   └── shared/                  # Общие контракты, DTO, типы и интерфейсы
-│       ├── src/
-│       │   ├── types/
-│       │   │   └── chess.ts     # Square, Piece, ChessMoveDto, GameStateDto и др.
-│       │   └── index.ts
-│       ├── package.json
-│       └── tsconfig.json
-│
-├── .gitignore                   # Чистый gitignore без лишнего мусора
-├── package.json                 # Корневой package.json со скриптами turbo
-├── pnpm-workspace.yaml          # Определение воркспейсов и зависимостей
-├── tsconfig.base.json           # Базовый tsconfig
-└── turbo.json                   # Пайплайны сборки, dev-режима и кэширования
+apps/
+  client/          # React 19 + Vite, FSD-слои в src/
+  server/          # NestJS: auth, profile, game, room, history, friends, notifications, admin
+packages/
+  shared/          # @chess/shared: контракты и события
+docs/              # asyncapi.yaml, runbook.md, гайды, OWASP-чек-лист и дизайн-документы
+kursach/           # описание урезанной версии и план этапов
 ```
 
----
+## Быстрый старт
 
-## 🚀 Быстрый старт
+Подробно — в [`docs/runbook.md`](docs/runbook.md).
 
-### 1. Установка зависимостей
 ```bash
 pnpm install
+docker compose up -d                     # postgres :5432, mailpit :1025/:8025, pgAdmin :5050
+pnpm prisma:generate
+pnpm --filter @chess/server prisma:deploy
+pnpm dev                                 # client :5173 + server :3000
 ```
 
-### 2. Запуск в режиме разработки (одновременно Frontend и Backend)
-```bash
-pnpm dev
-```
-- **Frontend (Vite)**: [http://localhost:5173](http://localhost:5173)
-- **Backend (NestJS API)**: [http://localhost:3000/api/health](http://localhost:3000/api/health)
-  - Тестовый endpoint шахматного состояния: `GET http://localhost:3000/api/chess/initial-state`
+Перед запуском сервера задайте окружение (`.env` или переменные процесса): обязательны `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`; для писем — `SMTP_HOST`/`SMTP_PORT` (локально Mailpit) или консольный транспорт без `SMTP_HOST`. Полный список — в `docs/runbook.md`.
+
+- Клиент: http://localhost:5173
+- API: http://localhost:3000/api/v1 (health: `/api/v1/health`)
+- Swagger: http://localhost:3000/api/docs
+- WebSocket: `ws://localhost:3000/game`, события — [`docs/asyncapi.yaml`](docs/asyncapi.yaml)
+
+## Проверки
 
-### 3. Сборка всех проектов
 ```bash
+pnpm lint
+pnpm typecheck
+pnpm test
 pnpm build
+pnpm --filter @chess/server check:contracts   # контракты @chess/shared
+pnpm --filter @chess/server check:auth        # e2e авторизации, нужен сервер и БД
+pnpm --filter @chess/server check:e2e         # полный сценарий, нужен сервер и БД
 ```
 
----
+## Документация
 
-## 🧩 Работа с пакетом `@chess/shared`
-Все общие DTO, модели и энумы описываются в `packages/shared/src/` и экспортируются через `packages/shared/src/index.ts`.
-
-Импорт доступен как на фронтенде, так и на бэкенде:
-```typescript
-import { GameStateDto, ChessMoveDto, PieceColor } from '@chess/shared';
-```
+- [`STATUS.md`](STATUS.md) — что реализовано и что осталось
+- [`kursach/README.md`](kursach/README.md) — отличия ветки `kursach` и остаток плана
+- [`kursach/chess-platform-plan.md`](kursach/chess-platform-plan.md) — план этапов курсовой
+- [`functionality.md`](functionality.md) — описание требований
+- [`docs/runbook.md`](docs/runbook.md) — локальный запуск и приёмка
+- [`docs/user-guide.md`](docs/user-guide.md), [`docs/admin-guide.md`](docs/admin-guide.md)
+- [`docs/asyncapi.yaml`](docs/asyncapi.yaml) — WebSocket-контракт
+- [`docs/owasp-checklist.md`](docs/owasp-checklist.md) — OWASP Top 10
+- [`DESIGN.md`](DESIGN.md) — визуальный мир «Клубный стол»
```

### `STATUS.md` — изменён

```diff
@@ -1,6 +1,6 @@
 # Статус Chess Application
 
-Срез на 27 ноября 2026, ветка `feature/opencode-skills`. Основа: `roadmap.md`, `functionality.md`, `project.md`, `changes.md` и текущий код в `apps/` и `packages/`. Описание ТЗ — в `functionality.md`, план по этапам — в `roadmap.md`; этот файл фиксирует, что уже сделано, а что только планируется.
+Срез на 20 декабря 2026, ветка `kursach` — урезанная версия от `diplom`. Основа: код в `apps/` и `packages/`, `functionality.md`, `roadmap.md`, `kursach/chess-platform-plan.md`, `changes.md`. Фиксирует, что уже работает в коде, а что остаётся планом.
 
 ---
 
@@ -8,121 +8,111 @@
 
 ### 1. Каркас и инфраструктура
 
-- **Монорепозиторий:** pnpm workspaces + Turborepo, пакеты `@chess/client`, `@chess/server`, `@chess/shared`. Корневые `pnpm dev` / `pnpm build`, общий `tsconfig.base.json`, ESLint и Prettier.
-- **Сервер:** NestJS 11 + Express, Socket.IO, Swagger на `/api/docs`, `GET /api/health`, ValidationPipe (`whitelist` + `transform`), cookie-parser, общая шина событий `InMemoryEventBus`. REST живёт под префиксом `/api/v1`.
-- **Клиент:** React 19 + Vite, TypeScript, роутер (`react-router-dom`), TanStack Query для серверного состояния, Zustand для локального UI, React Hook Form для форм. Vite проксирует `/api` на сервер.
-- **Данные:** PostgreSQL через Prisma, `docker-compose.yml` с сервисом Postgres. Схема содержит модели `User`, `Session`, `EmailToken`, `EmailOutbox`, `Room`, `Game`. Миграции для полей партии и часов применены.
-- **Общие контракты:** `packages/shared` — типы Color/Piece/Square/MoveDto/GameStateDto/RoomDto, `Reason`, `GameStatus`, `RoomStatus`, имена websocket-событий. Клиент и сервер импортируют один и тот же пакет.
-- **Архитектура:** серверные модули разделены на `domain / application / infrastructure / presentation`; клиент — на `app / pages / features / entities / shared`. Введён единый формат ошибки (`code`, `message`), единые константы по модулям, публичные баррели каталогов.
-- **Инструменты разработки:** `AGENTS.md` и журнал `changes.md`; 14 переносимых OpenCode-скиллов из гайда, 6 скиллов ponytail и 3 скилла самого проекта; graphify (CLI, граф кода, плагин и git-хуки); impeccable v4.11.1 с `PRODUCT.md` и `DESIGN.md`.
+- **Монорепозиторий:** pnpm workspaces + Turborepo, пакеты `@chess/client`, `@chess/server`, `@chess/shared`; скрипты `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm typecheck`.
+- **Сервер:** NestJS 11 + Express, Socket.IO (namespace `/game`), Swagger на `/api/docs` для REST, `GET /api/v1/health`, ValidationPipe (`whitelist` + `transform`), cookie-parser, единый формат ошибки (`code`, `message`), REST под `/api/v1`.
+- **События:** `InMemoryEventBus` в процессе; RabbitMQ и Redis не используются.
+- **Данные:** PostgreSQL 16 через Prisma; 15 миграций, модели `User`, `Session`, `EmailToken`, `EmailOutbox`, `Room`, `Game`, `FriendRequest`, `FriendInvitation`, `Friendship`, `Block`, `Country`, `AuditLog`, `SystemSetting`, `Notification`, `NotificationSetting`.
+- **Docker:** `docker-compose.yml` поднимает Postgres (`:5432`), Mailpit (`:1025`/`:8025`) и pgAdmin (`:5050`); backend/frontend в compose закомментированы — приложение запускается через pnpm.
+- **Клиент:** React 19 + Vite + TypeScript, `react-router-dom`, TanStack Query (серверное состояние, `AbortSignal`, общие `query-keys`), Zustand, React Hook Form. Слои FSD: `app / pages / features / entities / shared`; стили слайсов — CSS Modules, в `index.css` токены, reset и общие примитивы.
+- **Дизайн и локали:** тёмная тема по умолчанию, светлая через `data-theme="light"`, дизайн-система «Клубный стол» (`DESIGN.md`, `PRODUCT.md`), русская и английская локали, адаптив от 360 px.
+- **Общие контракты:** `packages/shared` — DTO и типы (`GameStateDto`, `RoomDto`, `HistoryRecordDto`, `NotificationDto`, …), `Reason`, `GameStatus`, `RoomStatus`, имена событий `WS_EVENTS`. Клиент и сервер импортируют один пакет.
+- **Архитектура:** серверные модули `auth`, `profile`, `game`, `room`, `history`, `friends`, `notifications`, `admin` разделены на `domain / application / infrastructure / presentation` с баррелями `index.ts`; общий код — в `src/shared`.
+- **Инструменты разработки:** `AGENTS.md`, журнал `changes.md`, проектные скиллы, graphify (граф кода и git-хуки), impeccable.
 
-### 2. Учётные записи и доступ (этап 1 roadmap)
+### 2. Учётные записи и доступ
 
-- Регистрация по email и имени (уникальность имени без регистра), обязательное согласие, пароль bcrypt со стоимостью 12 и предварительным хешем.
-- Подтверждение почты ссылкой, повторная отправка письма, сброс и смена пароля, страница политики конфиденциальности.
-- Вход по почте или имени; access-токен в памяти, refresh в cookie `HttpOnly`/`Secure`/`SameSite=Strict`, хеш refresh в таблице `Session`, семьи токенов, отзыв сессий, список сессий, отзыв одной, выход везде.
-- HTTP- и WebSocket-гварды: проверка сессии на каждом запросе и событии; WS-guard повешен на игровой шлюз. Проверка блокировки выполняется раньше проверки подтверждения почты.
-- Очередь писем в Postgres (`EmailOutbox`) с повторными попытками и воркером в том же процессе; SMTP и консольный транспорт.
-- Воркер очистки неподтверждённых учёток переведён на `@nestjs/schedule` (cron раз в час) и покрыт тестом.
-- `User` хранит `role`, `consentAt`, `emailVerifiedAt`, `blockedReason` — поля для будущей админки уже заведены.
+- Регистрация по email и имени, обязательное согласие, пароль bcrypt (cost 12) с SHA-256-прехэшем; имя уникально без учёта регистра, 3–20 символов.
+- Подтверждение почты ссылкой; сброс пароля по ссылке из письма (завершает все сессии); страница политики конфиденциальности.
+- Вход по email или имени; access-токен 15 минут в памяти, refresh — cookie `HttpOnly` + `SameSite=Strict` (+ `Secure` в проде), ротация refresh и отзыв всей семьи при повторном использовании.
+- Список сессий, отзыв одной, выход, выход везде; `DELETE /auth/account` удаляет аккаунт после проверки пароля: завершает активные партии победой соперника (`resignation`), удаляет комнаты, приглашения, дружбу, блокировки, токены и письма, в истории оставляет имя «Удалённый игрок».
+- HTTP- и WebSocket-гварды проверяют сессию на каждом запросе/событии; блокировка проверяется раньше подтверждения почты; `WsAuthGuard` повешен на игровой шлюз.
+- Очередь писем в Postgres (`EmailOutbox`) с повторами и воркером в том же процессе; transports: SMTP (Mailpit локально) и console. Cron-очистка неподтверждённых учёток раз в час.
 
-### 3. Партия (этап 2 roadmap) — реализовано ядро и серверный сценарий
+### 3. Партия
 
-- **Домен:** `Game` — агрегат с контрактом хода (полуход, SAN, UCI, FEN после хода, остатки времени), control/time control, часы, полный список причин завершения, отмена, ничья, takeback.
-- **Application:** `GameService` — ход с часами и компенсацией RTT, сдача, отмена и автоотмена, предложение и принятие ничьей, takeback, победа по `abandonment`, ленивая проверка просрочки. Девять действий игрока сведены к одному `actAsPlayer`; создание партии на двоих — через `createGameBetween`.
-- **Presentation:** `GamePresenter` собирает состояние из `GameSnapshot`: настоящие `isCheck`/`isCheckmate`/`isDraw`, причина окончания, оба таймера, серверное время, список ходов, висящие предложения ничьей и takeback. `GameGateway` подписывает сокет на комнату `game:<id>`, выполняет действия игрока, рассылает `game:state` и ошибки единым `GameErrorDto`. `userId` берётся из access-токена, а не из тела запроса.
-- **Сокеты:** контракт сообщений `type` / `id` / `payload`; события хода, сдачи, отмены, abandon, предложений ничьей и takeback, состояния и ошибки определены в `@chess/shared`.
-- **Хранилище:** Prisma-репозиторий партии сохраняет результат до возврата из сервиса; схема и миграции содержат поля контроля, причин и времени последнего события.
-- **Публичный `POST /games` удалён** — партию создаёт комната или тест через application-сервис.
-- **Redis и присутствие:** `ioredis` и сервис Redis в `docker-compose`, блокировка хода на 5 секунд, presence сокетов в Redis, запрет `abandonment`, пока соперник подключён или отсутствует менее 60 секунд. Perft-тесты обёртки над chess.js: старт до глубины 4, Kiwipete до глубины 3.
+- **Домен:** агрегат `Game` — ходы (полуход, SAN, UCI, FEN после хода, остатки времени), контроль времени и прибавка, часы, все причины завершения из курсовой, отмена, ничья по согласию, takeback, идемпотентность по `messageId`.
+- **Application (`GameService`):** ход с проверкой `chess.js`, часы с компенсацией RTT (половина RTT, не более 200 мс), ничья при недостаточном материале на флаге, ленивое определение просрочки часов и автоотмены через 60 секунд без хода, отмена до двух полуходов, сдача, ничья (предложение/принятие/отклонение), takeback (запрос/принятие/отклонение, в курсовой — в любой партии с согласия), повтор `messageId` возвращает состояние без нового хода, проверки `halfmove` и `fenBefore`.
+- **Блокировка и присутствие:** на один процесс — in-memory lock по игре; Redis, presence, `abandonment`/`claimVictory` и блокировка хода через Redis удалены осознанно (см. `docs/no-redis-friends-design.md`).
+- **Presentation:** `GamePresenter` собирает `GameStateDto` (`isCheck`, `isCheckmate`, `isDraw`, причина, часы, `serverTime`, ходы, `drawOffer`, `takebackRequest`); `GameGateway` в namespace `/game` обрабатывает `game:join`, `game:move`, `game:resign`, `game:abort`, `game:draw-*`, `game:takeback-*`, `game:ping`; после действия рассылает `game:state` в комнату `game:<id>`, при ошибке шлёт `game:error` инициатору и досылает ему актуальное состояние. `userId` берётся из access-токена.
+- **Хранилище:** Prisma-репозиторий сохраняет партию до публикации события и рассылки; сервер одноэкземплярный.
+- **Тесты:** perft обёртки над `chess.js` (старт до глубины 4, Kiwipete до 3), ходы, часы, ничьи, takeback, отмена, идемпотентность, шлюз и презентер.
 
-### 4. Комната и клиент — реализовано частично
+### 4. Комнаты
 
-- **Комната:** контракт по ТЗ — код из 8 символов, создатель и выбранный цвет, места белых/чёрных, наблюдатели до 20, контроль времени, рейтинговость, TTL 30 минут. Партия стартует автоматически при посадке второго игрока; реванш в той же комнате меняет цвета. Публичный список комнат убран, вход по id или коду, роли и действия — REST с авторизацией. Остаются QR-код, presence/Redis и уведомления по сокету.
-- **Клиент:** страницы входа, регистрации, подтверждения почты, забытого и сброса пароля, приватности и домашняя страница; две раскладки (публичная и приватная), русская и английская локали, светлая и тёмная тема, адаптивность от 360px. Доски, комнат, хода и сокетного клиента на интерфейсе пока нет.
+- Создание: цвет создателя, контроль времени из предустановок или свой (1–180 минут, прибавка 0–60 секунд), допуск наблюдателей.
+- Код комнаты из 8 символов алфавита из 32 знаков (без `I`, `O`, `0`, `1`), криптостойкая генерация `randomInt`.
+- Вход по коду и по ссылке `/room/:id`; роли белых, чёрных и наблюдателя занимаются только через REST; лимит наблюдателей из настроек (по умолчанию 20).
+- Автостарт партии после занятия второго места; одновременно допускаются одна ожидающая комната и одна активная партия с человеком, при старте ожидающая комната отменяется.
+- Отмена комнаты создателем; TTL пустой комнаты 30 минут (настройка); выход наблюдателя; реванш через REST (`/rematch`, `/rematch/accept`) со сменой цветов и новой партией.
+- Клиент: создание комнаты, вход по коду, экран комнаты со списком участников/наблюдателей, действиями комнаты и встроенной партией.
 
-### 5. Тесты и контроль качества
+### 5. Клиент партии
 
-- Модульные тесты пишутся вместе с правилами домена и сервисов (auth, game, presenter, gateway); acceptance-скрипт auth.
-- После каждой правки по правилу `changes-log` проверяются слои, баррели, структура папок и запускаются тесты, сборка и lint.
+- Страницы: главная, лендинг, вход, регистрация, подтверждение почты, забыл/сбросил пароль, приватность, комната и комната по id, история и просмотр партии, друзья, профиль и публичный профиль, уведомления, админка. Страницы подключаются через `React.lazy` + `Suspense`.
+- Доска: клик и перетаскивание, подсветка легальных ходов, последнего хода и шаха, превращение, переворот, один premove, нотация SAN/UCI и русская нотация, список ходов, часы с изолированным рендером (200 мс), звуки хода и шаха, подтверждения сдачи, ничьи и отмены, отмена доступна пока сыграно меньше двух полуходов.
+- Сокет-клиент: `game:join` с `lastPly` после переподключения, `game:state` в кэш React Query, `game:error` в ошибку экрана, `game:ping` раз в 5 секунд и RTT в `game:move.rttMs`, повторный `join` при `connect`.
+- После завершения партии в комнате доступны действия реванша; `game:state` приходит и после завершения партии вне действия игрока.
 
----
-
-## Что планируется реализовать
-
-### Остаток этапа 2 — партия двух людей
+### 6. История партий
 
-- QR-код комнаты и возврат гостя в комнату после входа; уведомления о реванше по сокету.
-- Занятый номер полухода отделяется от повтора messageId; id обработанных сообщений уже пишутся в партию.
-- Часы в домене: старт плюс прибавка, молчание до первых ходов, вычитание половины RTT не более 200 мс, точность 100 мс, ничья, если соперник не может поставить мат, `abandonment` после 60 секунд без соединения.
-- Отмена до двух полуходов и автоотмена по 60 секунд, ничья по согласию, takeback только в нерейтинговой партии с согласия.
-- Обрыв и переподключение 1–10 секунд, полное состояние за 2 секунды, heartbeat 25 секунд, вторая вкладка и перезагрузка.
-- Снимок активной партии в Redis и горизонтальное масштабирование рассылки сокетов (Postgres остаётся источником истины).
-- Удаление учётки по паролю: активная партия — сдача, пустые комнаты удаляются, соперник видит «Удалённый игрок».
-- **Клиент партии:** доска с перетаскиванием и кликом, подсветка легальных ходов/последнего хода/шаха, превращение, переворот, часы, список ходов, один premove, звук, подтверждения сдачи, ничьи и отмены партии до двух полуходов, запись `game:state` в кэш React Query; стили слайса — в CSS Modules.
-- Критерий готовности этапа: два браузера доигрывают партию после перезагрузки, повтор того же id хода не двигает фигуру дважды.
+- `GET /games` — по 20 записей, фильтры `result`, `from`, `to`, `color`, `opponent`, `category` (bullet/blitz/rapid), пагинация.
+- `GET /games/:id` — детальная партия для просмотра; `GET /games/:id/pgn` и `GET /games/export` — PGN одной или отфильтрованных/всех партий (отменённые не экспортируются, для своих партий пишутся `TerminationCode` и комментарии остатка времени).
+- `POST /games/import` — PGN текстом: до 5 МБ и 100 партий за запрос, не более 5 импортов в час и 1000 импортированных партий на пользователя; импортированные партии видны только владельцу.
+- UI: фильтры с URL-параметрами, список, просмотрщик с переходами по ходам, автопроигрыванием и скоростью, переворотом, стрелками и часами, экспорт и импорт PGN.
 
-### Этап 3 — история
+### 7. Друзья и приглашения
 
-- Поля партии: цвет, контроль, рейтинговость, рейтинги до/после, бот, признак импорта, причина, категория.
-- `GET` списка своих партий (20 на страницу, фильтры по результату, датам, цвету, сопернику, категории, рейтинговости).
-- Просмотр на том же просмотрщике доски: любой полуход, автопроигрывание, переворот, часы.
-- Экспорт PGN (все стандартные теги, `SetUp`/FEN, комментарии остатка) и импорт файла до 5 МБ / 100 партий с лимитами и проверкой ошибок; импорт виден только владельцу.
+- Поиск по началу имени (от 2 символов, до 20 результатов), администраторы и заблокированные скрыты; заявки: отправка, отмена, принятие, отклонение, лимит 50 исходящих; список друзей, удаление дружбы, блокировка/разблокировка.
+- Статусы друзей: «в сети» — неотозванная сессия с `lastUsedAt` не старше 2 минут; «в игре» — активная партия (`in_progress`) в модуле `games`.
+- Просмотр партий друга (кроме импортированных) через историю.
+- Приглашения: срок 5 минут, цвет и контроль времени, только для друзей и без блокировки; принятие создаёт комнату и сразу сажает обоих игроков, возвращает `roomId`/`roomCode`; отмена и отклонение; просроченные отклоняются.
+- UI: книга друзей с разделами (заявки и приглашения, друзья, исходящие, закрытые), поиск, форма приглашения, просмотр партий друга.
 
-### Этап 4 — люди вокруг партии
+### 8. Уведомления
 
-- Публичный профиль: имя, страна ISO 3166-1, три рейтинга, статистика; почта наружу не отдаётся.
-- Поиск по началу имени, заявки в друзья, список друзей со статусами присутствия, просмотр партий друга (кроме импорта).
-- Приглашения: контроль, рейтинговость, цвет, срок 5 минут; создают комнату и сразу сажают обоих, блокировка запрещает вход.
-- Лимиты игрока: одна активная партия с человеком, одна ожидающая комната, одна партия с ботом; пауза бота при живой партии.
-- Единая модель уведомлений: заявки, приглашения, старт, ничья, takeback, реванш; 2 секунды онлайн, 30 дней в базе, настройки по типам.
+- Модель `Notification` с ключом идемпотентности `(userId, key)` и настройками по типам: `friend_request`, `friend_accept`, `game_start`, `draw`, `takeback`, `rematch`, `admin`.
+- Подписчики шины: заявки и принятие дружбы, приглашения (типы `friend_request`/`friend_accept`), старт партии, реванш, ничья, takeback, блокировка/разблокировка и завершение партии администратором.
+- API: список по 20, счётчик непрочитанных, отметка одного и всех, удаление, чтение и изменение настроек; cron-очистка раз в сутки с сроком хранения из настроек (по умолчанию 30 дней).
+- Клиент: колокольчик со счётчиком, опрос каждые 15 секунд, браузерное уведомление при росте счётчика в скрытой вкладке (после разрешения), страница со списком, настройками и «прочитать все».
 
-### Этап 5 — рейтинг
+### 9. Профиль и администрирование
 
-- Три рейтинга (bullet/blitz/rapid), старт 1500, RD 350, волатильность 0,06; категория по \(T = t_0 + 40d\).
-- Glicko-2: один период на партию, пересчёт в одной транзакции с результатом и только один раз; контрольный пример 1500/200 → 1563,56 / 175,40.
-- Исключения: `aborted`, `administrative`, `inactivity`, бот, нерейтинговая, импорт; не более 10 партий с одним соперником за сутки; рост RD без игр.
-- Экран после партии, график за 7/30/90/365 дней и за всё время, раздельная статистика с людьми и ботом.
+- Справочник стран ISO 3166-1; публичный профиль без рейтинга; свой профиль: смена имени и страны, статистика партий и разбивка `byColor` (игры/победы/поражения/ничьи за белых и чёрных).
+- Удаление аккаунта из профиля с подтверждением пароля.
+- Админка (`/api/v1/admin`, роль `admin`, `AdminGuard`): список пользователей с поиском и фильтром блокировки, блокировка с причиной (завершает активную партию и уведомляет соперника), разблокировка, принудительный выход, журнал аудита, настройки (`maxObservers`, `roomTtlMinutes`, `notificationRetentionDays`, `mailDailyLimit`) с жёсткими пределами, статистика за 7/30/90 дней или произвольный период `from`/`to`.
+- CLI: `pnpm --filter @chess/server admin:create`, `admin:disable`.
+- UI админки: сводка, вкладки пользователей (подтверждение блокировки/разблокировки/выхода) и аудита, настройки.
 
-### Этап 6 — бот
+### 10. Проверки и документация
 
-- Stockfish отдельным процессом по UCI, пул из двух интерактивных процессов, не менее 8 уровней в справочнике.
-- Партии с ботом: цвет, контроль или без часов, стандартная позиция или FEN; лимиты времени ответа, не более 6 живых партий, закрытие по `inactivity`.
-- Ничья по оценке не хуже −50 сантипешек, takeback без согласия, пауза при живой партии с человеком, удаление учётки удаляет и партию с ботом.
+- Тесты на 20.12.2026: сервер — 188 тестов в 29 наборах (Jest), клиент — 23 теста; `pnpm lint`, `pnpm typecheck`, сборка проходят.
+- E2E-скрипты без CI: `check:contracts` (контракты `@chess/shared`), `check:auth`, `check:e2e` (сценарий с друзьями, приглашением, партией и историей); запускаются против локального сервера.
+- Документация: `docs/asyncapi.yaml` (сокет), `docs/runbook.md` (запуск и приёмка), `docs/user-guide.md`, `docs/admin-guide.md`, `docs/owasp-checklist.md`, `DESIGN.md`, `PRODUCT.md`, план курсовой `kursach/chess-platform-plan.md`.
 
-### Этап 7 — анализ и пояснения
-
-- Очередь заданий в Postgres + воркер (или RabbitMQ при необходимости), статусы с прогрессом, уведомление о готовности.
-- Два фоновых процесса Stockfish: глубина 18, MultiPV 2, один поток, хеш 64 МБ, лимит 120 полуходов, 30 секунд на позицию.
-- Классы ходов по \(\Delta W\), формулы вероятности и точности, тесты на сохранённых оценках.
-- Пояснения через адаптер Groq с проверкой SAN, повтором и шаблоном, кэшем и лимитами; рядом всегда оценка движка и пометка, что текст сделан моделью.
-- Разбор одной позиции через интерактивный пул, до 10 секунд и 6 запросов в минуту.
-
-### Этап 8 — задачи
+---
 
-- Отбор ошибок и грубых ошибок из своих партий (включая партии с ботом, без импорта), темы по порядку (мат, вилка, связка, сквозной удар, открытое нападение, материал, прочее).
-- Решение до 5 ходов с проверкой альтернатив через разбор позиции, подсказки, разбор после ответа.
-- Повторение по Лейтнеру: 1, 3, 7, 14, 30 суток; фильтры по теме и состоянию, статистика.
+## Что не реализовано или исключено
 
-### Этап 9 — картинка и поиск позиций
+### Остаток этапа 5 (realtime)
 
-- Загрузка изображения файлом/перетаскиванием/буфером/камерой, обрезка и согласие на отправку во внешний сервис.
-- Распознавание через адаптер Gemini: 8×8 и ориентация, проверка формата, подтверждение пользователем, валидация позиции и ручная правка.
-- Индекс своих позиций: точное совпадение и похожие по Жаккару ≥ 0,8.
-- База гроссмейстеров от 100 000 партий, загружаемая оператором, точный и похожий поиск с лимитами.
+- Лимиты сообщений и соединений: 20 сообщений в секунду, 10 соединений на пользователя, 100 на IP.
+- `claimVictory` и статус соперника (отключён/подключён); presence и `abandonment` удалены вместе с Redis.
+- Redis-адаптер и работа нескольких экземпляров; восстановление партий другим экземпляром и периодический свип просрочки (сейчас проверка ленивая при обращении).
+- HTTP rate limit на `/auth/*` и защита Swagger/заголовки — отмечены в `docs/owasp-checklist.md`.
 
-### Этап 10 — админ, оператор, приёмка
+### Сознательно исключено для `kursach`
 
-- Админка под `/api/v1/admin`: учётки, блокировка с причиной, принудительный выход, справочники, настройки с жёсткими пределами, сводка и неизменяемый журнал аудита.
-- Команды оператора: админы, письма и смена почты, загрузка базы, режим обслуживания, бэкап и восстановление, миграции, секреты, метрики, здоровье, очереди, повтор заданий.
-- Второй экземпляр API и рассылка через Redis, бэкап Postgres с PITR, логи без секретов, Swagger на все методы и AsyncAPI/раздел для сокета, руководства и итоговый прогон приёмки (perft, рейтинг, обрыв, PGN, LCP 2,5 с, контраст WCAG 2.1 AA).
+- RabbitMQ (уведомления идут через `InMemoryEventBus`), CI, бэкапы и PITR, Argon2id (остаётся bcrypt), Redis.
+- Рейтинговая механика и Glicko-2, бот/Stockfish, анализ и пояснения, задачи, распознавание позиций — это этапы полной версии `diplom`; в `kursach` их нет.
+- Рейтинг-поля и `inactivity` удалены из контрактов; takeback доступен в любой партии с согласия.
 
-### Сознательно вне плана
+### Не закрыто из приёмки
 
-Переписка, чат, турниры, автоподбор соперника, вход через внешние провайдеры, двухфакторная аутентификация, мобильные приложения и поиск читерства в этот план не входят.
+- Нагрузочные тесты и e2e в CI; Web Notifications и уведомления работают опросом (15 секунд), а не push по сокету.
+- Приёмка этапа 10 в полном объёме (несколько экземпляров API, бэкапы, внешние сканеры).
 
 ---
 
 ## Ближайший шаг
 
-Доделать этап 2: снимок партии в Redis, heartbeat и восстановление после обрыва, удаление учётки по паролю, QR комнаты, затем собрать доску и сокетного клиента. После этого переходить к этапу 3 (история и PGN).
+Закрыть остаток этапа 5: лимиты сообщений/соединений, статус соперника и `claimVictory` (in-memory presence в пределах одного экземпляра), затем синхронизировать `docs/asyncapi.yaml` и пройти приёмку курсовой.
```

### `kursach/README.md` — изменён

```diff
@@ -7,12 +7,18 @@
 - Рейтинговая механика целиком: поля `rated` в комнатах и партиях, чекбокс при создании комнаты, фильтр `rated` в истории, теги `Elo` не экспортируются. Все партии нерейтинговые.
 - Takeback доступен в любой партии с согласия соперника — ограничения по `rated` больше нет.
 - Код завершения `inactivity` удалён из контрактов, PGN и локалей.
+- Redis и presence: удалены `RedisService`, зависимость `ioredis`, сервис Redis в `docker-compose.yml`, блокировка хода через Redis, присутствие сокетов и правило `abandonment` (`claimAbandonment`, событие `GAME.ABANDON`, причина `abandonment` в контрактах, PGN и локалях). Осталась in-memory блокировка в пределах одного процесса.
 - Миграция `20261129120000_drop_rated` удаляет колонки `rated` из `rooms` и `games`.
 
 ## Что осталось от `diplom`
 
-Авторизация и сессии, профиль со странами и статистикой, комнаты (вход по коду, цвет, контроль времени, наблюдатели), игровое ядро, Socket.IO-партия, история с фильтрами, просмотр, экспорт и импорт PGN, друзья, уведомления, администрирование с CLI `admin:create`/`admin:disable`, Swagger, визуальный мир «Клубный стол». Фронтенд есть для всех перечисленных модулей.
+Авторизация и сессии, профиль со странами и статистикой, комнаты (вход по коду, цвет, контроль времени, наблюдатели), игровое ядро, Socket.IO-партия, история с фильтрами, просмотр, экспорт и импорт PGN, друзья с приглашениями на 5 минут, уведомления (в том числе о приглашениях), администрирование с CLI `admin:create`/`admin:disable`, Swagger, `docs/asyncapi.yaml`, OWASP-чек-лист, e2e-скрипты проверки, визуальный мир «Клубный стол». Фронтенд есть для всех перечисленных модулей.
 
 ## Пункты плана, которые пока не реализованы
 
-Приглашения друзьям на 5 минут, уведомления о приглашениях, RabbitMQ, e2e и нагрузочные тесты, полная приёмка этапа 10 (AsyncAPI, OWASP-чек-лист, бэкапы). Они описаны в `chess-platform-plan.md` и остаются следующими этапами kursach.
+- Этап 5 (realtime): лимиты 20 сообщений в секунду, 10 соединений на пользователя и 100 на IP; `game:claimVictory` и статус соперника; Redis-адаптер и работа нескольких экземпляров; отдельное восстановление и периодический свип просрочки (сейчас проверка ленивая при обращении).
+- Нагрузочные тесты; e2e-скрипты существуют, но запускаются вручную без CI.
+- Полная приёмка этапа 10: бэкапы, мультиинстанс и внешние сканеры исключены по решению пользователя; `docs/asyncapi.yaml` и `docs/owasp-checklist.md` уже есть.
+- Сознательно исключено: RabbitMQ (уведомления идут через `InMemoryEventBus`), CI, бэкапы, Argon2id (остаётся bcrypt).
+
+Остальные этапы полной версии (`diplom`) — рейтинг, бот, анализ, задачи, распознавание позиций — в `kursach` не входят. Подробности — в `chess-platform-plan.md` и `STATUS.md`.
```

### `docs/asyncapi.yaml` — изменён

```diff
@@ -10,6 +10,16 @@ info:
     участникам комнаты. Регистрация/логин/комнаты/история — REST API,
     описанное в Swagger (`/api/docs`); рематч — только HTTP (см. `x-http-rematch`).
     Источник имён событий: `packages/shared/src/events.ts`.
+
+    Сервер одноэкземплярный: партия хранится в PostgreSQL, подписки на комнаты —
+    в памяти процесса. Redis, presence и `abandonment` не используются; после
+    переподключения клиент снова шлёт `game:join` с последним известным `lastPly`,
+    в ответ всегда приходит полное `game:state`. Heartbeat: клиент раз в 5 секунд
+    шлёт `game:ping` с меткой времени, сервер отвечает `game:pong`; измеренный RTT
+    клиент передаёт в `game:move.rttMs` для компенсации часов. Отмена доступна,
+    пока сыграно меньше двух полуходов; при 60 секундах без хода партия
+    автоотменяется лениво при следующем обращении. Ошибки валидации DTO
+    (`ValidationPipe`) приходят событием socket.io `exception`.
 servers:
   default:
     url: localhost:3000
@@ -20,6 +30,7 @@ channels:
     description: |
       Socket.io namespace `/game`. Payload-объекты валидируются class-validator
       (`whitelist: true`), поля синхронизации часов в `game:move` необязательны.
+      После ошибки команды инициатору повторно отправляется актуальное `game:state`.
     publish:
       operationId: sendGameCommand
       summary: Команды клиента — серверу
@@ -49,7 +60,7 @@ components:
     gameJoin:
       name: game:join
       title: Подписка на партию
-      summary: Клиент запрашивает состояние и вступление в комнату `game:<gameId>`; `lastPly` — последний известный клиенту полуход для догонки.
+      summary: Клиент запрашивает состояние и вступление в комнату `game:<gameId>`; `lastPly` — последний известный клиенту полуход для догонки. Повторяется после переподключения; в ответ всегда приходит полное `game:state`.
       payload:
         $ref: '#/components/schemas/GameId'
       examples:
@@ -60,6 +71,7 @@ components:
     gamePing:
       name: game:ping
       title: Проверка соединения
+      summary: Клиент отправляет раз в 5 секунд; сервер отвечает `game:pong` с той же меткой.
       payload:
         $ref: '#/components/schemas/Ping'
       examples:
@@ -69,7 +81,7 @@ components:
     gameMove:
       name: game:move
       title: Ход
-      summary: '`messageId` защищает от повторной отправки, `halfmove`/`fenBefore`/`rttMs` — для синхронизации часов.'
+      summary: '`messageId` защищает от повторной отправки, `halfmove`/`fenBefore`/`rttMs` — для синхронизации часов и проверки рассинхрона.'
       payload:
         $ref: '#/components/schemas/MakeMove'
       examples:
@@ -90,6 +102,7 @@ components:
     gameAbort:
       name: game:abort
       title: Отменить партию
+      summary: Разрешена только пока сыграно меньше двух полуходов.
       payload:
         $ref: '#/components/schemas/GameId'
     gameDrawOffer:
@@ -125,7 +138,7 @@ components:
     gameState:
       name: game:state
       title: Полное состояние партии
-      summary: Отправляется подключившемуся клиенту в ответ на `game:join` и всем в комнате после действия.
+      summary: Отправляется подключившемуся клиенту в ответ на `game:join`, всем в комнате после действия, после завершения партии (включая таймаут и автоотмену) и инициатору при ошибке команды.
       payload:
         $ref: '#/components/schemas/GameState'
       examples:
@@ -147,6 +160,7 @@ components:
     gamePong:
       name: game:pong
       title: Ответ на ping
+      summary: Клиент вычисляет RTT и передаёт его в `game:move.rttMs`.
       payload:
         $ref: '#/components/schemas/Pong'
       examples:
@@ -211,7 +225,7 @@ components:
         lastPly:
           type: integer
           minimum: 0
-          description: Последний известный клиенту полуход; при расхождении сервер шлёт полное состояние.
+          description: Последний известный клиенту полуход; используется только в `game:join`.
     Ping:
       type: object
       required: [at]
@@ -277,7 +291,9 @@ components:
         to:
           $ref: '#/components/schemas/Square'
         promotion:
-          $ref: '#/components/schemas/PieceType'
+          type: string
+          enum: [n, b, r, q]
+          description: Только n/b/r/q.
         san:
           type: string
           example: Nf3
```

### `docs/owasp-checklist.md` — изменён

```diff
@@ -1,15 +1,15 @@
 # OWASP Top 10 — фактический статус Chess Application
 
-Оценка по коду ветки `kursach` на 29 ноября 2026 года. «Есть» — реализовано в коде,
+Оценка по коду ветки `kursach` на 20 декабря 2026 года. «Есть» — реализовано в коде,
 «Нет» — не реализовано или реализовано частично. CI и внешние сканеры в проекте
 намеренно не используются.
 
 | Категория | Статус | Что в коде / что осталось |
 | --- | --- | --- |
-| A01 broken access control / нарушение контроля доступа | Есть (частично) | `UseAuth()` + `HttpAuthGuard`, `WsAuthGuard` и `AdminGuard`; проверка доступа к партии через `IGameAccessClient`; операции с друзьями/приглашениями проверяют владельца. Нет: ограничения «не более одной ожидающей комнаты и одной активной партии», удаления учётки по паролю. |
+| A01 broken access control / нарушение контроля доступа | Есть (частично) | `UseAuth()` + `HttpAuthGuard`, `WsAuthGuard` и `AdminGuard`; проверка доступа к партии через `IGameAccessClient`; операции с друзьями/приглашениями проверяют владельца; лимиты «одна ожидающая комната и одна активная партия» и удаление учётки по паролю реализованы. Нет: rate limit на WebSocket-команды и соединения. |
 | A02 cryptographic failures / криптографические ошибки | Есть | bcryptjs (cost 12) с SHA-256-прехэшем пароля; JWT `accessSecret`/`refreshSecret` читаются из env и обязательны (`assertRequiredEnv`); refresh-токен хранится хэшем, ротируется и отзывается всей семьёй при повторном использовании. Нет: ротации секретов и аппаратного хранилища. |
 | A03 injection / инъекции | Есть | Все запросы к БД через Prisma (параметризованные запросы), DTO проходят `ValidationPipe({ whitelist: true, transform: true })` на HTTP и в WebSocket-шлюзе. Ввод PGN — текст, парсер ограничен по размеру/числу партий. |
-| A04 insecure design / небезопасный дизайн | Есть (частично) | Подтверждение e-mail, consent при регистрации, блокировка аккаунта, TTL комнат и приглашений. Нет: лимитов на число комнат/партий и самоудаления аккаунта. |
+| A04 insecure design / небезопасный дизайн | Есть (частично) | Подтверждение e-mail, consent при регистрации, блокировка аккаунта, TTL комнат и приглашений, лимиты комнат и активных партий, самоудаление аккаунта по паролю. |
 | A05 security misconfiguration / неверная конфигурация | Нет (есть дыры) | `app.enableCors({ origin: true, credentials: true })` — любой origin; нет `helmet`/security-заголовков; Swagger открыт на `/api/docs`; refresh-cookie `httpOnly` + `sameSite: strict`, но `secure` только при `NODE_ENV=production`. Нужно: whitelist origin'ов, security headers, выключить/docs в проде. |
 | A06 vulnerable and outdated components | Частично | Зависимости зафиксированы в `pnpm-lock.yaml`; обновление вручную. Нет: автоматической проверки уязвимостей (CI по решению проекта не добавляем). |
 | A07 identification and authentication failures | Есть (частично) | Access JWT 15m, refresh 30d с ротацией и обнаружением переиспользования; `httpOnly`, `sameSite: strict`, `secure` в проде. Есть внутренний троттлинг очереди писем (EMAIL_RATE_PER_MINUTE/HOUR). Нет: HTTP rate limit на `/auth/login`, `/auth/register`, `/auth/password/*`; CSRF-токена для cookie-refresh (сейчас защита только за счёт `sameSite: strict` — при смене на `Lax`/`None` нужен double-submit токен). |
@@ -22,4 +22,4 @@
 1. Заменить `origin: true` на список разрешённых origin'ов, добавить security headers (`helmet` или вручную).
 2. Добавить rate limit на auth-эндпоинты; для cookie-refresh — CSRF-токен при ослаблении `sameSite`.
 3. Закрыть или защитить Swagger в проде.
-4. Добавить `DELETE /auth/account` и ограничение одной активной партии/комнаты (описано в `docs/remaining-scope-design.md`).
+4. Добавить лимиты сообщений и соединений WebSocket (20 msg/s, 10 соединений на пользователя, 100 на IP); лимиты комнат и удаление аккаунта уже реализованы.
```

## 2026-12-17 — Правила использования graphify

В `AGENTS.md` добавлены разделы «Когда использовать graphify» и «Когда не использовать», плюс исключение: если файл уже локализован, читать напрямую. Цель — не гонять query по известным файлам и не ждать от графа ответов про поведение/рантайм.

### `AGENTS.md` — изменён

```diff
@@ -68,3 +68,21 @@ Rules:
 - Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
 - After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
 - A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
+
+### Когда использовать graphify
+
+- Первый заход в незнакомую часть кода: вопрос «где живёт символ/фича/модуль?».
+- Нужны связи между файлами или объяснение концепции: `graphify path`, `graphify explain`.
+- Нужна секция документа без открытия файла: `graphify section "<heading>"`.
+- Перед широким grep, если поиск по всему дереву даст много шума.
+- После изменения кода — `graphify update .` (AST-only, без API-затрат).
+
+### Когда не использовать
+
+- Файл и нужные строки уже известны — сразу `read`/`grep`, без query.
+- Вопрос о поведении, баге, UI, тестах или рантайме — граф не понимает исполнение.
+- Запрос вернул больше ~50 узлов или обрезался по budget — сузь запрос конкретным символом или переходи к grep.
+- Граф мог устареть до `graphify update` — не считай его источником истины.
+- Одна функция, класс, константа или строка в известном файле — grep/read быстрее.
+
+Исключение из правила «сначала graphify query»: если файл уже локализован предыдущим чтением или графом, читай его напрямую.
```

## 2026-12-10 — Дедупликация скиллов фронтенда

Правила декомпозиции, переиспользования, i18n и состояний остались только в активном `frontend-fsd`. `react-component-craft` сведён к ссылке, `ui-system-and-a11y` оставил только уникальные a11y-паттерны, `frontend-perf-guard` — только перформанс. Палитра/CSS Modules/`tabular-nums` — в `DESIGN.md` и `frontend-fsd`.

Проверка: frontmatter `name` совпадает с папкой у всех четырёх скиллов, точных дублирующих строк — 0.

### `.opencode/skills/frontend-perf-guard/SKILL.md` — изменён

```diff
@@ -8,7 +8,7 @@ description: >-
 
 # Frontend Performance Guard
 
-Не меняй токены и компоненты из `DESIGN.md` ради скорости: оптимизация не должна ломать дизайн-систему.
+Общие правила компонентов и структуры — в `frontend-fsd`; здесь только перформанс.
 
 1. **Code Splitting**: новые страницы и тяжёлые модули в `app/router.tsx` подключаются через `React.lazy` + `Suspense`, чтобы стартовый JS-чанк не превышал 500 kB.
 2. **Изоляция частых обновлений**: тикающие таймеры (часы партии `200ms`) и анимации живут в отдельном компоненте, не вызывая ререндер доски (`Board`) или больших таблиц.
```

### `.opencode/skills/react-component-craft/SKILL.md` — изменён

```diff
@@ -9,18 +9,6 @@ description: >-
 
 # React Component Craft
 
-Источник дизайн-системы — `DESIGN.md`; стили и доступность — в `ui-system-and-a11y`, производительность — в `frontend-perf-guard`.
-
-1. **Декомпозиция до начала кода**: перед написанием компонента сразу проектируй дерево подкомпонентов (`ui/`) и хуков (`model/use-*.ts`). Каждая самостоятельная зона (шапка, фильтры, таблица/список, форма, модалка, таймер) выносится в отдельный небольшой файл (< 150–180 строк) с одной ответственностью.
-2. **Переиспользование существующего**: перед созданием любого UI-элемента, хелпера или хука сначала проверь `shared/ui`, `shared/lib` и `entities/*/ui` (через `graphify query` или поиск). Если паттерн нужен в двух и более местах (дропдаун, подтверждение, пагинация, формат даты, `URLSearchParams`, `useDismissable`) — сразу используй существующий или вынеси в `shared/`, не дублируй.
-3. **Плоский JSX**: никаких вложенных тернарников (`a ? b : c ? d : e`). Используй ранние возвраты и короткие хелперы.
-4. **Строгий i18n**: никаких захардкоженных пользовательских строк, ошибок или плейсхолдеров — всё из `shared/i18n`.
-5. **Три состояния данных**: каждый блок с запросом явно обрабатывает `loading` (скелетон/лоадер), `error` (с повтором) и `empty`.
-
-## Чек-лист перед завершением
-
-- [ ] Компонент короче ~180 строк, логика и таймеры вынесены в `model/`?
-- [ ] Проверены `shared/ui` и `shared/lib` на наличие готовых примитивов?
-- [ ] В JSX нет вложенных тернарников и захардкоженных строк?
-- [ ] Обработаны `loading`, `error` и `empty`?
+Правила декомпозиции, разделения `ui/` и `model/`, переиспользования, плоского JSX, i18n и состояний `loading`/`error`/`empty` зафиксированы в `frontend-fsd`, раздел «Чистота кода и UI/UX». Читай их оттуда, здесь не дублируй.
 
+Детали: `DESIGN.md` (палитра), `ui-system-and-a11y` (доступность), `frontend-perf-guard` (производительность).
```

### `.opencode/skills/ui-system-and-a11y/SKILL.md` — изменён

```diff
@@ -8,18 +8,14 @@ description: >-
 
 # UI System & Accessibility
 
-Источник палитры, типографики и компонентов — `DESIGN.md`; hex-значения в компонентах не дублируются. Токены заданы в `:root`, тёмная тема по умолчанию, светлая — через `data-theme="light"`.
+Палитра 60-30-10, токены `:root`, CSS Modules и `tabular-nums` описаны в `DESIGN.md` и `frontend-fsd`; здесь не дублируются. `data-mode` не заводить.
 
-1. **Палитра 60-30-10**: 60% фон (`--bg`), 30% поверхности (`--surface` / `--surface-alt` + `--border`), 10% акценты (`--primary`, `--accent`, семантика только точечно). `data-mode` не заводить.
-2. **CSS Modules**: локальные стили новых слайсов и страниц — в `*.module.css` рядом с компонентом; в `index.css` остаются только `:root`-токены, reset и базовые примитивы.
-3. **Типографика**: `font-variant-numeric: tabular-nums` обязателен для часов, кодов комнат, счётчиков и таблиц.
-4. **Интерактивные паттерны**: запрещены нативные `<details>` для меню. Дропдауны и модалки закрываются по `Escape` и клику вне, имеют `aria-expanded` и возвращают фокус на триггер.
-5. **Живые статусы**: важные изменения (шах, результат партии, ошибки форм) объявляются через `aria-live="polite"` или `role="alert"`.
+1. **Интерактивные паттерны**: не используй нативные `<details>` для меню. Дропдауны и модалки закрываются по `Escape` и клику вне, имеют `aria-expanded` и возвращают фокус на триггер.
+2. **Живые статусы**: объявляй шах, результат партии и ошибки форм через `aria-live="polite"` или `role="alert"`.
+3. **Подтверждения**: показывай панель подтверждения только после действия пользователя, не постоянно.
 
 ## Чек-лист перед завершением
 
-- [ ] Стили вынесены в `*.module.css` и используют только `:root`-токены?
-- [ ] Для цифр/часов/таблиц задан `tabular-nums`?
 - [ ] Дропдауны/модалки закрываются по `Escape` и клику вне, без `<details>`?
-- [ ] Панели подтверждения показываются только по действию, а не постоянно?
-
+- [ ] Важные изменения объявлены через `aria-live`/`role="alert"`?
+- [ ] Панель подтверждения появляется только по тригеру?
```

## 2026-12-10 — Явные правила декомпозиции в frontend-fsd

Правила из недоступных сейчас скиллов `react-component-craft`/`ui-system-and-a11y`/`frontend-perf-guard` продублированы прямо в `frontend-fsd`: после написания кода декомпозировать компоненты >150–180 строк, выносить логику в `model/use-*`, искать переиспользуемые примитивы в `shared/`, обрабатывать loading/error/empty и сверять всё дерево `apps/client/src` с чек-листом `changes-log`.

### `.opencode/skills/frontend-fsd/SKILL.md` — изменён

```diff
@@ -110,8 +110,12 @@ Access-токен слать в `Authorization`. Refresh остаётся cookie
 
 ## Чистота кода и UI/UX
 
-Следуй `DESIGN.md` и трём соседним скиллам, не дублируя их правила здесь:
+После написания кода проверь и исправь в том же слайсе:
 
-- `react-component-craft` — декомпозиция, переиспользование, i18n, состояния `loading`/`error`/`empty`.
-- `ui-system-and-a11y` — 60-30-10, CSS Modules, `tabular-nums`, доступные меню и статусы.
-- `frontend-perf-guard` — чанки, изоляция таймеров, мемоизация, дебаунс.
+- **Декомпозиция:** компонент длиннее ~150–180 строк или с несколькими независимыми зонами разбей на `ui/<Zone>.tsx`; таймеры, эффекты и сложные формы вынеси в `model/use-*.ts`. В `ui/` оставь только рендер.
+- **Переиспользование:** перед новым UI-элементом, хелпером или хуком проверь `shared/ui`, `shared/lib`, `entities/*/ui`. Паттерн нужен в двух местах — используй существующий или вынеси в `shared/`, не дублируй.
+- **Плоский JSX:** замени вложенные тернарники ранними возвратами или короткими хелперами; пользовательские строки бери только из `shared/i18n`.
+- **Состояния:** каждый блок с запросом явно обрабатывает `loading`, `error` (с повтором) и `empty`.
+- **Структура:** сверь всё дерево `apps/client/src`, направления импортов FSD, баррели `index.ts` и лимит 7 файлов в каталоге без индекса. Полный чек-лист — в `changes-log`.
+
+Детали: `DESIGN.md`, `react-component-craft`, `ui-system-and-a11y`, `frontend-perf-guard`.
```

## 2026-12-10 — Уточнение текста подтверждения отмены партии

При ревью шага 4 нашёл расхождение: кнопка отмены доступна до двух полуходов, а текст подтверждения говорил «Ходов ещё не было». Формулировка исправлена в RU/EN.

### `apps/client/src/shared/i18n/locales/en.ts` — изменён

```diff
@@ -179,7 +179,7 @@ export const en = {
     resignConfirm: 'Resign? The game will be lost.',
     drawConfirm: 'Offer a draw to your opponent?',
     abort: 'Abort game',
-    abortConfirm: 'Abort the game? No moves have been made yet.',
+    abortConfirm: 'Abort the game? This is possible before two half-moves.',
     confirm: 'Confirm',
     cancelAction: 'Cancel',
     drawOffer: 'Offer draw',
```

### `apps/client/src/shared/i18n/locales/ru.ts` — изменён

```diff
@@ -177,7 +177,7 @@ export const ru = {
     resignConfirm: 'Сдаться? Партия закончится поражением.',
     drawConfirm: 'Предложить сопернику ничью?',
     abort: 'Отменить партию',
-    abortConfirm: 'Отменить партию? Ходов ещё не было.',
+    abortConfirm: 'Отменить партию? Это возможно до двух полуходов.',
     confirm: 'Подтвердить',
     cancelAction: 'Отмена',
     drawOffer: 'Предложить ничью',
```

## 2026-12-10 — Фаза 4: отмена партии и приёмка

Добавлена кнопка `game:abort` в контролы живой партии (до двух полуходов) с общим подтверждением через `HeldPanel` и ключами `game.abort`/`game.abortConfirm` в RU/EN. Обновлён STATUS.md. Проверено в живом браузере: кнопка → панель подтверждения → success, партия завершена как отменённая.

Проверки: клиент 23/23, typecheck, lint, сборка (чанк 407 kB), 10 экранов без ошибок консоли и переполнений.

### `apps/client/src/features/game/ui/GameControls.tsx` — изменён

```diff
@@ -11,6 +11,7 @@ interface GameControlsProps {
   onDraw: () => void;
   onTakeback: () => void;
   onResign: () => void;
+  onAbort: () => void;
 }
 
 export function GameControls({
@@ -20,11 +21,22 @@ export function GameControls({
   onDraw,
   onTakeback,
   onResign,
+  onAbort,
 }: GameControlsProps) {
   if (!canAct) return null;
 
   return (
     <div className={`actions ${styles.actionsGame}`}>
+      {state.moves.length < 2 && (
+        <button
+          className="button button--ghost"
+          type="button"
+          disabled={confirming}
+          onClick={onAbort}
+        >
+          {ru.game.abort}
+        </button>
+      )}
       <button
         className="button button--ghost"
         type="button"
```

### `apps/client/src/features/game/ui/GameView.tsx` — изменён

```diff
@@ -40,7 +40,7 @@ export function GameView({
     userId === room.whitePlayerId ? 'w' : userId === room.blackPlayerId ? 'b' : null;
   const [flipped, setFlipped] = useState(myColor === 'b');
   const [notation, setNotation] = useState<Notation>('san');
-  const [confirmAction, setConfirmAction] = useState<'resign' | 'draw' | null>(null);
+  const [confirmAction, setConfirmAction] = useState<'resign' | 'draw' | 'abort' | null>(null);
   const russian = getLocale() === 'ru';
 
   useGameSounds({ state, myColor });
@@ -126,6 +126,7 @@ export function GameView({
             onDraw={() => setConfirmAction('draw')}
             onTakeback={() => act(WS_EVENTS.GAME.TAKEBACK_REQUEST)}
             onResign={() => setConfirmAction('resign')}
+            onAbort={() => setConfirmAction('abort')}
           />
         </div>
       </div>
```

### `apps/client/src/features/game/ui/HeldPanel.tsx` — изменён

```diff
@@ -7,7 +7,13 @@ import { ru } from '@/shared/i18n';
 
 import styles from './HeldPanel.module.css';
 
-type ConfirmAction = 'resign' | 'draw' | null;
+type ConfirmAction = 'resign' | 'draw' | 'abort' | null;
+
+const CONFIRM = {
+  resign: { text: ru.game.resignConfirm, event: WS_EVENTS.GAME.RESIGN, danger: true },
+  draw: { text: ru.game.drawConfirm, event: WS_EVENTS.GAME.DRAW_OFFER, danger: false },
+  abort: { text: ru.game.abortConfirm, event: WS_EVENTS.GAME.ABORT, danger: false },
+} as const;
 
 const HELD_TONE_CLASS = {
   active: styles.heldSlotActive,
@@ -59,19 +65,16 @@ export function HeldPanel({
 
   const body = () => {
     if (confirmAction) {
+      const confirm = CONFIRM[confirmAction];
       return (
         <div className={styles.heldSlotBody} role="alertdialog">
-          <p>{confirmAction === 'resign' ? ru.game.resignConfirm : ru.game.drawConfirm}</p>
+          <p>{confirm.text}</p>
           <div className="actions">
             <button
-              className={confirmAction === 'resign' ? 'button button--danger' : 'button'}
+              className={confirm.danger ? 'button button--danger' : 'button'}
               type="button"
               onClick={() => {
-                onAct(
-                  confirmAction === 'resign'
-                    ? WS_EVENTS.GAME.RESIGN
-                    : WS_EVENTS.GAME.DRAW_OFFER,
-                );
+                onAct(confirm.event);
                 onCancelConfirm();
               }}
             >
```

### `apps/client/src/shared/i18n/locales/en.ts` — изменён

```diff
@@ -178,6 +178,8 @@ export const en = {
     resign: 'Resign',
     resignConfirm: 'Resign? The game will be lost.',
     drawConfirm: 'Offer a draw to your opponent?',
+    abort: 'Abort game',
+    abortConfirm: 'Abort the game? No moves have been made yet.',
     confirm: 'Confirm',
     cancelAction: 'Cancel',
     drawOffer: 'Offer draw',
```

### `apps/client/src/shared/i18n/locales/ru.ts` — изменён

```diff
@@ -176,6 +176,8 @@ export const ru = {
     resign: 'Сдаться',
     resignConfirm: 'Сдаться? Партия закончится поражением.',
     drawConfirm: 'Предложить сопернику ничью?',
+    abort: 'Отменить партию',
+    abortConfirm: 'Отменить партию? Ходов ещё не было.',
     confirm: 'Подтвердить',
     cancelAction: 'Отмена',
     drawOffer: 'Предложить ничью',
```

### `STATUS.md` — изменён

```diff
@@ -59,7 +59,7 @@
 - Обрыв и переподключение 1–10 секунд, полное состояние за 2 секунды, heartbeat 25 секунд, вторая вкладка и перезагрузка.
 - Снимок активной партии в Redis и горизонтальное масштабирование рассылки сокетов (Postgres остаётся источником истины).
 - Удаление учётки по паролю: активная партия — сдача, пустые комнаты удаляются, соперник видит «Удалённый игрок».
-- **Клиент партии:** доска с перетаскиванием и кликом, подсветка легальных ходов/последнего хода/шаха, превращение, переворот, часы, список ходов, один premove, звук, подтверждения сдачи и ничьей, запись `game:state` в кэш React Query.
+- **Клиент партии:** доска с перетаскиванием и кликом, подсветка легальных ходов/последнего хода/шаха, превращение, переворот, часы, список ходов, один premove, звук, подтверждения сдачи, ничьи и отмены партии до двух полуходов, запись `game:state` в кэш React Query; стили слайса — в CSS Modules.
 - Критерий готовности этапа: два браузера доигрывают партию после перезагрузки, повтор того же id хода не двигает фигуру дважды.
 
 ### Этап 3 — история
```

## 2026-12-10 — Исправления по ревью шагов 0–3

Ревью нашло две недоработки: `styles.friendEntryPlain` использовался в друзьях, но не был объявлен в CSS-модуле; `AdminUsersTab.tsx` оставался 278 строк с тремя независимыми зонами. Добавлено объявление модификатора, `ConfirmBanner` и `UsersTable` вынесены в отдельные файлы, `AppliedFilters` вынесен из `HistoryFilters` (107 → 78 строк). Проверено: клиент 23/23, typecheck, lint, сборка, 10 экранов в браузере без ошибок консоли.

### `apps/client/src/features/admin/ui/AdminUsersTab.tsx` — изменён

```diff
@@ -1,4 +1,3 @@
-import type { Dispatch, SetStateAction } from 'react';
 import { useState } from 'react';
 
 import { useAdminActions, useAdminUsers } from '@/features/admin/model/use-admin';
@@ -6,184 +5,10 @@ import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
 import { ru } from '@/shared/i18n';
 
 import styles from './AdminPanel.module.css';
-import { EmptyJournal, SkeletonRows, ZoneError } from './AdminStates';
+import { ConfirmBanner, type Pending } from './ConfirmBanner';
+import { UsersTable } from './UsersTable';
 
-type PendingAction = 'block' | 'unblock' | 'logout';
-type Pending = { id: string; username: string; action: PendingAction };
 type Actions = ReturnType<typeof useAdminActions>;
-type UsersQuery = ReturnType<typeof useAdminUsers>;
-
-const AUDIT_ACTIONS: Record<string, string> = {
-  block: ru.admin.block,
-  unblock: ru.admin.unblock,
-  logout: ru.admin.logout,
-};
-
-function ConfirmBanner({
-  confirm,
-  reason,
-  setReason,
-  needsReason,
-  pending,
-  error,
-  onRun,
-  onCancel,
-}: {
-  confirm: Pending;
-  reason: string;
-  setReason: (value: string) => void;
-  needsReason: boolean;
-  pending: boolean;
-  error: boolean;
-  onRun: () => void;
-  onCancel: () => void;
-}) {
-  return (
-    <div className={styles.confirmBanner}>
-      <span className={styles.confirmLabel}>
-        {error ? (
-          <span>
-            {ru.admin.actionError}{' '}
-            <button
-              className="button button--ghost button--small"
-              type="button"
-              disabled={pending}
-              onClick={onRun}
-            >
-              {ru.admin.retry}
-            </button>
-          </span>
-        ) : (
-          `${AUDIT_ACTIONS[confirm.action]}: ${confirm.username}`
-        )}
-      </span>
-      {needsReason && (
-        <input
-          className={`field__input ${styles.confirmInput}`}
-          aria-label={ru.admin.reason}
-          placeholder={ru.admin.reason}
-          value={reason}
-          onChange={(event) => setReason(event.target.value)}
-          maxLength={500}
-        />
-      )}
-      <button
-        className="button button--danger button--small"
-        type="button"
-        disabled={pending || (needsReason && !reason.trim())}
-        onClick={onRun}
-      >
-        {ru.game.confirm}
-      </button>
-      <button
-        className="button button--ghost button--small"
-        type="button"
-        disabled={pending}
-        onClick={onCancel}
-      >
-        {ru.friends.cancel}
-      </button>
-    </div>
-  );
-}
-
-function UsersTable({
-  users,
-  page,
-  setPage,
-  onConfirm,
-  onClearConfirm,
-  periodName,
-  canExtendPeriod,
-  onExtendPeriod,
-}: {
-  users: UsersQuery;
-  page: number;
-  setPage: Dispatch<SetStateAction<number>>;
-  onConfirm: (pending: Pending) => void;
-  onClearConfirm: () => void;
-  periodName: string;
-  canExtendPeriod: boolean;
-  onExtendPeriod: () => void;
-}) {
-  return (
-    <div className={styles.table} id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users">
-      <div className={styles.headRow}>
-        <span>{ru.admin.player}</span>
-        <span>{ru.admin.status}</span>
-        <span>{ru.admin.actionLabel}</span>
-      </div>
-      {users.isLoading && <SkeletonRows />}
-      {users.error && (
-        <ZoneError message={ru.admin.usersError} onRetry={() => void users.refetch()} />
-      )}
-      {users.data?.items.length === 0 && (
-        <EmptyJournal
-          message={ru.admin.emptyFor(periodName)}
-          canExtendPeriod={canExtendPeriod}
-          onExtendPeriod={onExtendPeriod}
-        />
-      )}
-      {users.data?.items.map((item) => (
-        <div className={styles.row} key={item.id}>
-          <span>{item.username}</span>
-          <span className={`${styles.status}${item.active ? '' : ` ${styles.statusBlocked}`}`}>
-            {item.active ? ru.admin.active : ru.admin.blocked}
-          </span>
-          <span className={styles.actions}>
-            <button
-              className="button button--ghost button--small"
-              type="button"
-              onClick={() =>
-                onConfirm({
-                  id: item.id,
-                  username: item.username,
-                  action: item.active ? 'block' : 'unblock',
-                })
-              }
-            >
-              {item.active ? ru.admin.block : ru.admin.unblock}
-            </button>
-            <button
-              className="button button--ghost button--small"
-              type="button"
-              onClick={() => onConfirm({ id: item.id, username: item.username, action: 'logout' })}
-            >
-              {ru.admin.logout}
-            </button>
-          </span>
-        </div>
-      ))}
-      <div className={styles.pager}>
-        <button
-          className="button button--ghost button--small"
-          type="button"
-          disabled={page <= 1}
-          onClick={() => {
-            setPage((value) => value - 1);
-            onClearConfirm();
-          }}
-        >
-          {ru.history.prev}
-        </button>
-        <span className="tnum">
-          {page} / {users.data?.pages ?? page} · {users.data?.total ?? 0}
-        </span>
-        <button
-          className="button button--ghost button--small"
-          type="button"
-          disabled={!users.data || page >= users.data.pages}
-          onClick={() => {
-            setPage((value) => value + 1);
-            onClearConfirm();
-          }}
-        >
-          {ru.history.next}
-        </button>
-      </div>
-    </div>
-  );
-}
 
 export function AdminUsersTab({
   active,
@@ -268,9 +93,7 @@ export function AdminUsersTab({
           setPage={setPage}
           onConfirm={setConfirm}
           onClearConfirm={() => setConfirm(null)}
-          periodName={period.periodName}
-          canExtendPeriod={period.period !== '30'}
-          onExtendPeriod={() => period.setPeriod('30')}
+          period={period}
         />
       )}
     </>
```

### `apps/client/src/features/admin/ui/ConfirmBanner.tsx` — новый файл

```diff
@@ -0,0 +1,80 @@
+import { ru } from '@/shared/i18n';
+
+import styles from './AdminPanel.module.css';
+
+export type PendingAction = 'block' | 'unblock' | 'logout';
+export type Pending = { id: string; username: string; action: PendingAction };
+
+const AUDIT_ACTIONS: Record<string, string> = {
+  block: ru.admin.block,
+  unblock: ru.admin.unblock,
+  logout: ru.admin.logout,
+};
+
+export function ConfirmBanner({
+  confirm,
+  reason,
+  setReason,
+  needsReason,
+  pending,
+  error,
+  onRun,
+  onCancel,
+}: {
+  confirm: Pending;
+  reason: string;
+  setReason: (value: string) => void;
+  needsReason: boolean;
+  pending: boolean;
+  error: boolean;
+  onRun: () => void;
+  onCancel: () => void;
+}) {
+  return (
+    <div className={styles.confirmBanner}>
+      <span className={styles.confirmLabel}>
+        {error ? (
+          <span>
+            {ru.admin.actionError}{' '}
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              disabled={pending}
+              onClick={onRun}
+            >
+              {ru.admin.retry}
+            </button>
+          </span>
+        ) : (
+          `${AUDIT_ACTIONS[confirm.action]}: ${confirm.username}`
+        )}
+      </span>
+      {needsReason && (
+        <input
+          className={`field__input ${styles.confirmInput}`}
+          aria-label={ru.admin.reason}
+          placeholder={ru.admin.reason}
+          value={reason}
+          onChange={(event) => setReason(event.target.value)}
+          maxLength={500}
+        />
+      )}
+      <button
+        className="button button--danger button--small"
+        type="button"
+        disabled={pending || (needsReason && !reason.trim())}
+        onClick={onRun}
+      >
+        {ru.game.confirm}
+      </button>
+      <button
+        className="button button--ghost button--small"
+        type="button"
+        disabled={pending}
+        onClick={onCancel}
+      >
+        {ru.friends.cancel}
+      </button>
+    </div>
+  );
+}
```

### `apps/client/src/features/admin/ui/UsersTable.tsx` — новый файл

```diff
@@ -0,0 +1,105 @@
+import type { Dispatch, SetStateAction } from 'react';
+
+import { useAdminUsers } from '@/features/admin/model/use-admin';
+import type { AdminPeriodState } from '@/features/admin/model/use-admin-period';
+import { ru } from '@/shared/i18n';
+
+import styles from './AdminPanel.module.css';
+import { EmptyJournal, SkeletonRows, ZoneError } from './AdminStates';
+import type { Pending } from './ConfirmBanner';
+
+type UsersQuery = ReturnType<typeof useAdminUsers>;
+
+export function UsersTable({
+  users,
+  page,
+  setPage,
+  onConfirm,
+  onClearConfirm,
+  period,
+}: {
+  users: UsersQuery;
+  page: number;
+  setPage: Dispatch<SetStateAction<number>>;
+  onConfirm: (pending: Pending) => void;
+  onClearConfirm: () => void;
+  period: AdminPeriodState;
+}) {
+  return (
+    <div className={styles.table} id="admin-panel-users" role="tabpanel" aria-labelledby="admin-tab-users">
+      <div className={styles.headRow}>
+        <span>{ru.admin.player}</span>
+        <span>{ru.admin.status}</span>
+        <span>{ru.admin.actionLabel}</span>
+      </div>
+      {users.isLoading && <SkeletonRows />}
+      {users.error && (
+        <ZoneError message={ru.admin.usersError} onRetry={() => void users.refetch()} />
+      )}
+      {users.data?.items.length === 0 && (
+        <EmptyJournal
+          message={ru.admin.emptyFor(period.periodName)}
+          canExtendPeriod={period.period !== '30'}
+          onExtendPeriod={() => period.setPeriod('30')}
+        />
+      )}
+      {users.data?.items.map((item) => (
+        <div className={styles.row} key={item.id}>
+          <span>{item.username}</span>
+          <span className={`${styles.status}${item.active ? '' : ` ${styles.statusBlocked}`}`}>
+            {item.active ? ru.admin.active : ru.admin.blocked}
+          </span>
+          <span className={styles.actions}>
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              onClick={() =>
+                onConfirm({
+                  id: item.id,
+                  username: item.username,
+                  action: item.active ? 'block' : 'unblock',
+                })
+              }
+            >
+              {item.active ? ru.admin.block : ru.admin.unblock}
+            </button>
+            <button
+              className="button button--ghost button--small"
+              type="button"
+              onClick={() => onConfirm({ id: item.id, username: item.username, action: 'logout' })}
+            >
+              {ru.admin.logout}
+            </button>
+          </span>
+        </div>
+      ))}
+      <div className={styles.pager}>
+        <button
+          className="button button--ghost button--small"
+          type="button"
+          disabled={page <= 1}
+          onClick={() => {
+            setPage((value) => value - 1);
+            onClearConfirm();
+          }}
+        >
+          {ru.history.prev}
+        </button>
+        <span className="tnum">
+          {page} / {users.data?.pages ?? page} · {users.data?.total ?? 0}
+        </span>
+        <button
+          className="button button--ghost button--small"
+          type="button"
+          disabled={!users.data || page >= users.data.pages}
+          onClick={() => {
+            setPage((value) => value + 1);
+            onClearConfirm();
+          }}
+        >
+          {ru.history.next}
+        </button>
+      </div>
+    </div>
+  );
+}
```

### `apps/client/src/features/friends/ui/FriendsPanel.module.css` — изменён

```diff
@@ -160,6 +160,10 @@
   box-shadow: none;
 }
 
+/* Модификатор без собственных свойств: включает видимость действий в правиле ниже. */
+.friendEntryPlain {
+}
+
 .friendEntry:first-child {
   border-top: 1px solid var(--border);
 }
```

### `apps/client/src/features/history/ui/AppliedFilters.tsx` — новый файл

```diff
@@ -0,0 +1,78 @@
+import type { HistoryListParams } from '@/entities/history';
+import { serializeListParams } from '@/features/history/model/journal';
+import { ru } from '@/shared/i18n';
+
+import styles from './HistoryList.module.css';
+
+type FilterKey = Exclude<keyof HistoryListParams, 'page'>;
+
+type AppliedProps = {
+  params: HistoryListParams;
+  onApply: (search: string) => void;
+  onClear: () => void;
+};
+
+function chips(params: HistoryListParams): { key: FilterKey; label: string }[] {
+  const result: { key: FilterKey; label: string }[] = [];
+  if (params.result) result.push({ key: 'result', label: ru.history[params.result] });
+  if (params.category) {
+    result.push({
+      key: 'category',
+      label: `${ru.history.category}: ${ru.profile[params.category]}`,
+    });
+  }
+  if (params.color) {
+    result.push({
+      key: 'color',
+      label: `${ru.history.color}: ${params.color === 'w' ? ru.room.white : ru.room.black}`,
+    });
+  }
+  if (params.opponent) {
+    result.push({ key: 'opponent', label: `${ru.history.opponent}: ${params.opponent}` });
+  }
+  if (params.from) result.push({ key: 'from', label: `${ru.history.from}: ${params.from}` });
+  if (params.to) result.push({ key: 'to', label: `${ru.history.to}: ${params.to}` });
+  return result;
+}
+
+export function countApplied(params: HistoryListParams): number {
+  return chips(params).length;
+}
+
+export function AppliedFilters({ params, onApply, onClear }: AppliedProps) {
+  const applied = chips(params);
+  const removeFilter = (key: FilterKey) => {
+    const next: HistoryListParams = { ...params, page: 1 };
+    delete next[key];
+    onApply(serializeListParams(next));
+  };
+
+  if (applied.length === 0) return null;
+
+  return (
+    <ul className={styles.journalChips} aria-label={ru.history.appliedFilters}>
+      {applied.map((chip) => (
+        <li key={chip.key}>
+          <button
+            className={styles.journalChip}
+            type="button"
+            aria-label={`${ru.history.removeFilter}: ${chip.label}`}
+            onClick={() => removeFilter(chip.key)}
+          >
+            {chip.label}
+            <span aria-hidden="true">×</span>
+          </button>
+        </li>
+      ))}
+      <li>
+        <button
+          className={[styles.journalChip, styles.journalChipReset].filter(Boolean).join(' ')}
+          type="button"
+          onClick={onClear}
+        >
+          {ru.history.resetAll}
+        </button>
+      </li>
+    </ul>
+  );
+}
```

### `apps/client/src/features/history/ui/HistoryFilters.tsx` — изменён

```diff
@@ -5,6 +5,7 @@ import type { HistoryListParams } from '@/entities/history';
 import { serializeListParams } from '@/features/history/model/journal';
 import { ru } from '@/shared/i18n';
 
+import { countApplied } from './AppliedFilters';
 import styles from './HistoryList.module.css';
 import { PgnExportButton } from './HistoryPgnActions';
 
@@ -17,8 +18,6 @@ type Filters = {
   to: string;
 };
 
-type FilterKey = Exclude<keyof HistoryListParams, 'page'>;
-
 type Props = {
   params: HistoryListParams;
   onApply: (search: string) => void;
@@ -40,7 +39,7 @@ function toFilters(params: HistoryListParams): Filters {
 export function HistoryFilters({ params, onApply, onClear, onExportError }: Props) {
   const { register, handleSubmit, reset } = useForm<Filters>({ defaultValues: toFilters(params) });
   const filtersRef = useRef<HTMLDetailsElement>(null);
-  const applied = chips(params);
+  const applied = countApplied(params);
 
   useEffect(() => reset(toFilters(params)), [params, reset]);
 
@@ -69,7 +68,7 @@ export function HistoryFilters({ params, onApply, onClear, onExportError }: Prop
     <details className={styles.journalFilter} ref={filtersRef}>
       <summary className={styles.journalFilterToggle}>
         {ru.history.filters}
-        {applied.length > 0 && <span className={styles.journalFilterCount}>{applied.length}</span>}
+        {applied > 0 && <span className={styles.journalFilterCount}>{applied}</span>}
       </summary>
       <form className={styles.journalFilterForm} onSubmit={apply}>
         <label className="field">
@@ -123,66 +122,3 @@ export function HistoryFilters({ params, onApply, onClear, onExportError }: Prop
     </details>
   );
 }
-
-type AppliedProps = {
-  params: HistoryListParams;
-  onApply: (search: string) => void;
-  onClear: () => void;
-};
-
-function chips(params: HistoryListParams): { key: FilterKey; label: string }[] {
-  const result: { key: FilterKey; label: string }[] = [];
-  if (params.result) result.push({ key: 'result', label: ru.history[params.result] });
-  if (params.category) {
-    result.push({
-      key: 'category',
-      label: `${ru.history.category}: ${ru.profile[params.category]}`,
-    });
-  }
-  if (params.color) {
-    result.push({
-      key: 'color',
-      label: `${ru.history.color}: ${params.color === 'w' ? ru.room.white : ru.room.black}`,
-    });
-  }
-  if (params.opponent) {
-    result.push({ key: 'opponent', label: `${ru.history.opponent}: ${params.opponent}` });
-  }
-  if (params.from) result.push({ key: 'from', label: `${ru.history.from}: ${params.from}` });
-  if (params.to) result.push({ key: 'to', label: `${ru.history.to}: ${params.to}` });
-  return result;
-}
-
-export function AppliedFilters({ params, onApply, onClear }: AppliedProps) {
-  const applied = chips(params);
-  const removeFilter = (key: FilterKey) => {
-    const next: HistoryListParams = { ...params, page: 1 };
-    delete next[key];
-    onApply(serializeListParams(next));
-  };
-
-  if (applied.length === 0) return null;
-
-  return (
-    <ul className={styles.journalChips} aria-label={ru.history.appliedFilters}>
-      {applied.map((chip) => (
-        <li key={chip.key}>
-          <button
-            className={styles.journalChip}
-            type="button"
-            aria-label={`${ru.history.removeFilter}: ${chip.label}`}
-            onClick={() => removeFilter(chip.key)}
-          >
-            {chip.label}
-            <span aria-hidden="true">×</span>
-          </button>
-        </li>
-      ))}
-      <li>
-        <button className={[styles.journalChip, styles.journalChipReset].filter(Boolean).join(" ")} type="button" onClick={onClear}>
-          {ru.history.resetAll}
-        </button>
-      </li>
-    </ul>
-  );
-}
```

### `apps/client/src/features/history/ui/HistoryList.tsx` — изменён

```diff
@@ -4,7 +4,8 @@ import { useSearchParams } from 'react-router-dom';
 import { parseListParams, serializeListParams } from '@/features/history/model/journal';
 import { useHistoryPages } from '@/features/history/model/use-history';
 
-import { AppliedFilters, HistoryFilters } from './HistoryFilters';
+import { AppliedFilters } from './AppliedFilters';
+import { HistoryFilters } from './HistoryFilters';
 import { HistoryGames } from './HistoryGames';
 import styles from './HistoryList.module.css';
 import { HistoryImport } from './HistoryPgnActions';
```

## 2026-12-10 — Фаза 3: стили в CSS Modules

Три агента и основная сессия перенесли slice-специфичные стили в `*.module.css`: game (5 модулей), admin (расширен существующий), friends/history (подключены и дополнены уже существующие модули). Общие примитивы (`.button`, `.field__input`, `.alert`, `.badge`, `.square`, `.clock`, `.moves`) остались глобальными. Из `index.css` удалены мёртвые дубли перенесённых правил (3373 → 2625 строк) и старый `@keyframes deal`.

Проверки: клиент 23/23, typecheck, сборка (чанк 406 kB), lint. Реальный браузер: 10 экранов, 0 ошибок консоли, 0 горизонтальных переполнений; визуально сверены комната, друзья, история, просмотр партии и админка.

### `apps/client/src/features/admin/ui/AdminAuditTab.tsx` — изменён

```diff
@@ -42,11 +42,11 @@ export function AdminAuditTab({
       )}
       {audit.data?.map((entry) => (
         <div className={`${styles.row} ${styles.auditRow}`} key={entry.id}>
-          <time className="admin-ledger-row__date tnum">
+          <time className={`${styles.date} tnum`}>
             {entry.createdAt.slice(0, 16).replace('T', ' ')}
           </time>
           <span>{AUDIT_ACTIONS[entry.action] ?? entry.action}</span>
-          <span className="admin-ledger-row__details">
+          <span className={styles.details}>
             {entry.actorId} → {entry.targetId ?? '—'}
             {entry.reason ? ` · ${ru.admin.reason}: ${entry.reason}` : ''}
           </span>
```

### `apps/client/src/features/admin/ui/AdminKpiRow.tsx` — изменён

```diff
@@ -21,7 +21,7 @@ function KpiCard({
   incomplete: boolean;
 }) {
   let content: ReactNode = value;
-  if (loading) content = <span className="admin-ledger-skeleton" aria-hidden="true" />;
+  if (loading) content = <span className={styles.skeleton} aria-hidden="true" />;
   else if (incomplete || value === undefined) content = '—';
 
   const danger = isDanger && (value ?? 0) > 0;
```

### `apps/client/src/features/admin/ui/AdminPanel.module.css` — изменён

```diff
@@ -162,6 +162,65 @@
   padding-top: 8px;
 }
 
+.skeleton {
+  display: inline-block;
+  width: 40px;
+  height: 1em;
+  border-radius: 6px;
+  background: var(--surface-alt);
+}
+
+.skeletonRow {
+  display: grid;
+  grid-template-columns: minmax(0, 1fr) 130px minmax(0, auto);
+  align-items: center;
+  gap: 16px;
+  min-height: 48px;
+  padding: 10px 8px;
+  border-bottom: 1px solid var(--border);
+}
+
+.skeletonRow > span {
+  display: block;
+  height: 12px;
+  border-radius: 6px;
+  background: var(--surface-alt);
+}
+
+.skeletonRow > span:nth-child(2) {
+  width: 60%;
+}
+
+.skeletonRow > span:nth-child(3) {
+  width: 80%;
+}
+
+.date,
+.details {
+  color: var(--muted);
+  font-size: 0.875rem;
+}
+
+.details {
+  min-width: 0;
+  overflow-wrap: anywhere;
+}
+
+.empty,
+.error {
+  display: flex;
+  align-items: center;
+  justify-content: space-between;
+  gap: 12px;
+  padding: 16px 8px;
+  color: var(--muted);
+  border-bottom: 1px solid var(--border);
+}
+
+.error {
+  color: var(--danger);
+}
+
 @media (max-width: 960px) {
   .kpiGrid {
     grid-template-columns: repeat(2, minmax(0, 1fr));
@@ -189,3 +248,15 @@
   }
 }
 
+@media (max-width: 560px) {
+  .skeletonRow {
+    grid-template-columns: minmax(0, 1fr);
+    gap: 4px;
+  }
+
+  .empty,
+  .error {
+    flex-wrap: wrap;
+  }
+}
+
```

### `apps/client/src/features/admin/ui/AdminSettingsCard.tsx` — изменён

```diff
@@ -32,7 +32,7 @@ export function AdminSettingsCard({
     <section className={styles.card}>
       <h2 className="panel__title">{ru.admin.settings}</h2>
       {settings.isLoading && (
-        <div className="skeleton-row" aria-hidden="true">
+        <div className={styles.skeletonRow} aria-hidden="true">
           <span />
           <span />
           <span />
```

### `apps/client/src/features/admin/ui/AdminStates.tsx` — изменён

```diff
@@ -1,8 +1,10 @@
 import { ru } from '@/shared/i18n';
 
+import styles from './AdminPanel.module.css';
+
 export function ZoneError({ message, onRetry }: { message: string; onRetry: () => void }) {
   return (
-    <div className="admin-ledger-error" role="alert">
+    <div className={styles.error} role="alert">
       <span>{message}</span>
       <button className="button button--ghost button--small" type="button" onClick={onRetry}>
         {ru.admin.retry}
@@ -15,7 +17,7 @@ export function SkeletonRows() {
   return (
     <>
       {[0, 1, 2].map((row) => (
-        <div className="skeleton-row" aria-hidden="true" key={row}>
+        <div className={styles.skeletonRow} aria-hidden="true" key={row}>
           <span />
           <span />
           <span />
@@ -35,7 +37,7 @@ export function EmptyJournal({
   onExtendPeriod: () => void;
 }) {
   return (
-    <div className="admin-ledger-empty">
+    <div className={styles.empty}>
       <p>{message}</p>
       {canExtendPeriod && (
         <button
```

### `apps/client/src/features/friends/ui/FriendRequestsList.tsx` — изменён

```diff
@@ -4,6 +4,8 @@ import { useNavigate } from 'react-router-dom';
 import { useFriendActions, useInvitationActions } from '@/features/friends/model/use-friends';
 import { ru } from '@/shared/i18n';
 
+import styles from './FriendsPanel.module.css';
+
 export type DoorEntry =
   | { kind: 'request'; due: string; request: FriendRequestDto }
   | { kind: 'invitation'; due: string; invitation: FriendInvitationDto };
@@ -23,21 +25,21 @@ function IncomingList({ entries }: { entries: DoorEntry[] }) {
   const inviteActions = useInvitationActions();
 
   return (
-    <section className="club-section" id="club-door" aria-label={ru.friends.atDoor}>
+    <section className={styles.clubSection} id="club-door" aria-label={ru.friends.atDoor}>
       <h2 className="panel__title">{ru.friends.atDoor}</h2>
       {entries.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
-      <div className="club-notes">
+      <div className={styles.clubNotes}>
         {entries.map((entry) =>
           entry.kind === 'request' ? (
-            <article className="notice notice--held club-note" key={`request-${entry.request.id}`}>
-              <div className="club-note__head">
-                <span className="club-note__name">
+            <article className={['notice', 'notice--held', styles.clubNote].filter(Boolean).join(" ")} key={`request-${entry.request.id}`}>
+              <div className={styles.clubNoteHead}>
+                <span className={styles.clubNoteName}>
                   {entry.request.requesterName ?? entry.request.requesterId}
                 </span>
-                <span className="club-note__kind">{ru.friends.requestLabel}</span>
-                <span className="club-note__when tnum">{entry.request.createdAt.slice(0, 10)}</span>
+                <span className={styles.clubNoteKind}>{ru.friends.requestLabel}</span>
+                <span className={[styles.clubNoteWhen, 'tnum'].filter(Boolean).join(" ")}>{entry.request.createdAt.slice(0, 10)}</span>
               </div>
-              <div className="club-note__actions">
+              <div className={styles.clubNoteActions}>
                 <button
                   className="button button--small"
                   type="button"
@@ -60,20 +62,20 @@ function IncomingList({ entries }: { entries: DoorEntry[] }) {
             </article>
           ) : (
             <article
-              className="notice notice--held club-note"
+              className={['notice', 'notice--held', styles.clubNote].filter(Boolean).join(" ")}
               key={`invitation-${entry.invitation.id}`}
             >
-              <div className="club-note__head">
-                <span className="club-note__name">
+              <div className={styles.clubNoteHead}>
+                <span className={styles.clubNoteName}>
                   {entry.invitation.inviterName ?? entry.invitation.inviterId}
                 </span>
-                <span className="club-note__kind">{ru.friends.invitationLabel}</span>
-                <span className="club-note__when tnum">
+                <span className={styles.clubNoteKind}>{ru.friends.invitationLabel}</span>
+                <span className={[styles.clubNoteWhen, 'tnum'].filter(Boolean).join(" ")}>
                   {ru.room.minutes} {entry.invitation.timeControlMinutes ?? '—'} · {ru.room.increment}{' '}
                   {entry.invitation.timeControlIncrementSeconds ?? '—'}
                 </span>
               </div>
-              <div className="club-note__actions">
+              <div className={styles.clubNoteActions}>
                 <button
                   className="button button--small"
                   type="button"
@@ -138,17 +140,17 @@ function OutgoingList({
   ];
 
   return (
-    <section className="club-section" id="club-awaiting" aria-label={ru.friends.awaiting}>
+    <section className={styles.clubSection} id="club-awaiting" aria-label={ru.friends.awaiting}>
       <h2 className="panel__title">{ru.friends.awaiting}</h2>
       {rows.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
-      <div className="club-register">
+      <div className={styles.clubRegister}>
         {rows.map((row) => (
-          <div className="friend-entry friend-entry--plain" key={row.id}>
-            <div className="friend-entry__row">
-              <span className="friend-entry__name-text">{row.name}</span>
-              <span className="friend-entry__kind">{row.kind}</span>
-              <span className="friend-entry__when tnum">{row.when}</span>
-              <div className="friend-entry__actions">
+          <div className={[styles.friendEntry, styles.friendEntryPlain].filter(Boolean).join(" ")} key={row.id}>
+            <div className={styles.friendEntryRow}>
+              <span className={styles.friendEntryNameText}>{row.name}</span>
+              <span className={styles.friendEntryKind}>{row.kind}</span>
+              <span className={[styles.friendEntryWhen, 'tnum'].filter(Boolean).join(" ")}>{row.when}</span>
+              <div className={styles.friendEntryActions}>
                 <button className="button button--ghost button--small" type="button" onClick={row.cancel}>
                   {row.cancelLabel}
                 </button>
```

### `apps/client/src/features/friends/ui/FriendSearch.tsx` — изменён

```diff
@@ -4,6 +4,8 @@ import { useSession } from '@/entities/user';
 import { useFriendActions, useFriendSearch } from '@/features/friends/model/use-friends';
 import { ru } from '@/shared/i18n';
 
+import styles from './FriendsPanel.module.css';
+
 type Props = {
   onClose: () => void;
   onInvite: (target: { id: string; username: string }) => void;
@@ -17,8 +19,8 @@ export function FriendSearch({ onClose, onInvite }: Props) {
   const started = query.length >= 2;
 
   return (
-    <section className="panel club-search" aria-label={ru.friends.search}>
-      <div className="club-search__head">
+    <section className={['panel', styles.clubSearch].filter(Boolean).join(" ")} aria-label={ru.friends.search}>
+      <div className={styles.clubSearchHead}>
         <h2 className="panel__title">{ru.friends.findPlayer}</h2>
         <button className="button button--ghost button--small" type="button" onClick={onClose}>
           {ru.common.dismiss}
@@ -41,16 +43,16 @@ export function FriendSearch({ onClose, onInvite }: Props) {
         </p>
       )}
       {started && search.data?.items.length === 0 && <p className="room-hint">{ru.friends.empty}</p>}
-      <div className="club-register">
+      <div className={styles.clubRegister}>
         {search.data?.items.map((item) => (
-          <div className="friend-entry friend-entry--plain" key={item.id}>
-            <div className="friend-entry__row">
-              <span className="friend-entry__name-text">{item.username}</span>
-              <span className="friend-entry__presence">
-                <span className="friend-entry__dot" aria-hidden="true" />
+          <div className={[styles.friendEntry, styles.friendEntryPlain].filter(Boolean).join(" ")} key={item.id}>
+            <div className={styles.friendEntryRow}>
+              <span className={styles.friendEntryNameText}>{item.username}</span>
+              <span className={styles.friendEntryPresence}>
+                <span className={styles.friendEntryDot} aria-hidden="true" />
                 {item.online ? ru.friends.online : ru.friends.offline}
               </span>
-              <div className="friend-entry__actions">
+              <div className={styles.friendEntryActions}>
                 <button
                   className="button button--small"
                   type="button"
```

### `apps/client/src/features/friends/ui/FriendsList.tsx` — изменён

```diff
@@ -4,29 +4,37 @@ import { useState } from 'react';
 import { useFriendActions, useFriendGames } from '@/features/friends/model/use-friends';
 import { ru } from '@/shared/i18n';
 
+import styles from './FriendsPanel.module.css';
+
 type Props = {
   friends: FriendSummaryDto[];
   onInvite: (target: { id: string; username: string }) => void;
   onFind: () => void;
 };
 
+const presenceClass: Record<'on' | 'game' | 'off', string> = {
+  on: styles.friendEntryPresenceOn,
+  game: styles.friendEntryPresenceGame,
+  off: '',
+};
+
 export function FriendsList({ friends, onInvite, onFind }: Props) {
   const [expanded, setExpanded] = useState<string | null>(null);
   const games = useFriendGames(expanded);
   const actions = useFriendActions();
 
   return (
-    <section className="club-section" id="club-club" aria-label={ru.friends.clubList}>
+    <section className={styles.clubSection} id="club-club" aria-label={ru.friends.clubList}>
       <h2 className="panel__title">{ru.friends.clubList}</h2>
       {friends.length === 0 && (
-        <div className="club-empty club-empty--inline">
-          <p className="club-empty__text">{ru.friends.emptyHint}</p>
+        <div className={[styles.clubEmpty, styles.clubEmptyInline].filter(Boolean).join(" ")}>
+          <p className={styles.clubEmptyText}>{ru.friends.emptyHint}</p>
           <button className="button button--ghost button--small" type="button" onClick={onFind}>
             {ru.friends.findPlayer}
           </button>
         </div>
       )}
-      <div className="club-register">
+      <div className={styles.clubRegister}>
         {friends.map((friend) => {
           const presence = friend.inGame ? 'game' : friend.online ? 'on' : 'off';
           const presenceLabel = friend.inGame
@@ -37,10 +45,10 @@ export function FriendsList({ friends, onInvite, onFind }: Props) {
           const isOpen = expanded === friend.id;
 
           return (
-            <div className="friend-entry" key={friend.id}>
-              <div className="friend-entry__row">
+            <div className={styles.friendEntry} key={friend.id}>
+              <div className={styles.friendEntryRow}>
                 <button
-                  className="friend-entry__name"
+                  className={styles.friendEntryName}
                   type="button"
                   aria-expanded={isOpen}
                   aria-controls={`games-${friend.id}`}
@@ -48,11 +56,11 @@ export function FriendsList({ friends, onInvite, onFind }: Props) {
                 >
                   {friend.username}
                 </button>
-                <span className={`friend-entry__presence friend-entry__presence--${presence}`}>
-                  <span className="friend-entry__dot" aria-hidden="true" />
+                <span className={`${styles.friendEntryPresence} ${presenceClass[presence] ?? ''}`}>
+                  <span className={styles.friendEntryDot} aria-hidden="true" />
                   {presenceLabel}
                 </span>
-                <div className="friend-entry__actions">
+                <div className={styles.friendEntryActions}>
                   <button
                     className="button button--ghost button--small"
                     type="button"
@@ -70,8 +78,8 @@ export function FriendsList({ friends, onInvite, onFind }: Props) {
                 </div>
               </div>
               {isOpen && (
-                <div className="friend-entry__detail" id={`games-${friend.id}`}>
-                  <div className="friend-entry__detail-head">
+                <div className={styles.friendEntryDetail} id={`games-${friend.id}`}>
+                  <div className={styles.friendEntryDetailHead}>
                     <button
                       className="button button--small"
                       type="button"
@@ -79,7 +87,7 @@ export function FriendsList({ friends, onInvite, onFind }: Props) {
                     >
                       {ru.friends.invite}
                     </button>
-                    <span className="friend-entry__detail-label">{ru.friends.friendGames}</span>
+                    <span className={styles.friendEntryDetailLabel}>{ru.friends.friendGames}</span>
                   </div>
                   {games.isLoading && <p className="page-loader">{ru.common.loading}</p>}
                   {games.error && (
@@ -89,12 +97,12 @@ export function FriendsList({ friends, onInvite, onFind }: Props) {
                   )}
                   {games.data?.length === 0 && <p className="room-hint">{ru.friends.noGames}</p>}
                   {games.data?.map((game) => (
-                    <div className="friend-entry-game" key={game.id}>
-                      <span className="friend-entry-game__date tnum">
+                    <div className={styles.friendEntryGame} key={game.id}>
+                      <span className={[styles.friendEntryGameDate, 'tnum'].filter(Boolean).join(" ")}>
                         {game.startedAt?.slice(0, 10)}
                       </span>
                       <span>{ru.history[game.result]}</span>
-                      <span className="friend-entry-game__meta">{game.category ?? '—'}</span>
+                      <span className={styles.friendEntryGameMeta}>{game.category ?? '—'}</span>
                     </div>
                   ))}
                 </div>
```

### `apps/client/src/features/friends/ui/FriendsPanel.module.css` — новый файл

```diff
@@ -0,0 +1,300 @@
+.clubBook {
+  display: grid;
+  gap: 16px;
+}
+
+.clubToc {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 8px;
+  padding-bottom: 10px;
+  border-bottom: 1px solid var(--border);
+}
+
+.clubTocItem {
+  display: inline-flex;
+  align-items: center;
+  gap: 10px;
+  min-height: 44px;
+  padding: 8px 14px;
+  font: inherit;
+  color: var(--text);
+  background: transparent;
+  border: 1px solid transparent;
+  border-radius: 10px;
+  cursor: pointer;
+}
+
+.clubTocItem:hover {
+  border-color: var(--border);
+}
+
+.clubTocItem[aria-current='location'] {
+  background: var(--accent-soft);
+  border-color: var(--accent);
+}
+
+.clubTocCount {
+  font-weight: 700;
+  color: var(--text);
+}
+
+.clubSection {
+  display: grid;
+  gap: 12px;
+  align-content: start;
+}
+
+.clubNotes {
+  display: grid;
+  gap: 8px;
+}
+
+.clubNote {
+  gap: 8px;
+}
+
+.clubNoteHead,
+.clubNoteActions {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: baseline;
+  gap: 4px 12px;
+}
+
+.clubNoteName {
+  font-weight: 600;
+  overflow-wrap: anywhere;
+}
+
+.clubNoteKind,
+.clubNoteWhen {
+  font-size: 0.85rem;
+  color: var(--text);
+}
+
+.clubNoteWhen {
+  margin-left: auto;
+}
+
+.clubNoteActions {
+  align-items: center;
+  gap: 8px;
+}
+
+.clubNoteActions :global(.button) {
+  min-height: 44px;
+}
+
+.clubRegister {
+  display: grid;
+}
+
+.clubEmpty {
+  display: grid;
+  justify-items: start;
+  gap: 12px;
+  max-width: 60ch;
+  padding: 16px 0 24px;
+}
+
+.clubEmptyInline {
+  padding: 0 0 12px;
+}
+
+.clubEmptyTitle {
+  font-size: 1.15rem;
+}
+
+.clubEmptyText {
+  color: var(--muted);
+}
+
+.clubSearch,
+.clubInvite {
+  gap: 16px;
+}
+
+.clubSearchHead,
+.clubInviteHead {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: baseline;
+  justify-content: space-between;
+  gap: 8px 16px;
+}
+
+.clubSearch :global(.button),
+.clubInvite :global(.button) {
+  min-height: 44px;
+}
+
+@media (max-width: 640px) {
+  .clubToc {
+    flex-wrap: nowrap;
+    overflow-x: auto;
+  }
+
+  .clubTocItem {
+    flex: 0 0 auto;
+    white-space: nowrap;
+  }
+
+  .clubNoteWhen {
+    margin-left: 0;
+  }
+}
+.inviteForm {
+  display: grid;
+  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
+  gap: 12px;
+  align-items: end;
+}
+
+.friendEntry {
+  padding: 10px 0;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-bottom: 1px solid var(--border);
+  border-radius: 12px;
+  box-shadow: none;
+}
+
+.friendEntry:first-child {
+  border-top: 1px solid var(--border);
+}
+
+.friendEntryRow {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 6px 16px;
+  min-height: 44px;
+}
+
+.friendEntryName, .friendEntryNameText {
+  font: inherit;
+  font-weight: 600;
+  color: var(--text);
+}
+
+.friendEntryName {
+  min-height: 44px;
+  padding: 6px 0;
+  text-align: left;
+  background: transparent;
+  border: 0;
+  cursor: pointer;
+}
+
+.friendEntryName:hover {
+  color: var(--primary);
+  text-decoration: underline;
+}
+
+.friendEntryNameText {
+  overflow-wrap: anywhere;
+}
+
+.friendEntryPresence {
+  display: inline-flex;
+  align-items: center;
+  gap: 6px;
+  font-size: 0.85rem;
+  color: var(--muted);
+}
+
+.friendEntryDot {
+  width: 8px;
+  height: 8px;
+  background: var(--muted);
+  border-radius: 50%;
+}
+
+.friendEntryPresenceOn .friendEntryDot {
+  background: var(--success);
+}
+
+.friendEntryPresenceGame {
+  color: var(--text);
+}
+
+.friendEntryPresenceGame .friendEntryDot {
+  background: var(--accent);
+}
+
+.friendEntryKind, .friendEntryWhen {
+  font-size: 0.85rem;
+  color: var(--muted);
+}
+
+.friendEntryWhen {
+  margin-left: auto;
+  overflow-wrap: anywhere;
+}
+
+.friendEntryActions {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 8px;
+  margin-left: auto;
+  opacity: 0;
+  transition: opacity 150ms ease-out;
+}
+
+.friendEntry:hover .friendEntryActions, .friendEntry:focus-within .friendEntryActions, .friendEntryPlain .friendEntryActions {
+  opacity: 1;
+}
+
+.friendEntryActions :global(.button) {
+  min-height: 44px;
+}
+
+.friendEntryDetail {
+  display: grid;
+  gap: 8px;
+  padding: 4px 0 10px;
+}
+
+.friendEntryDetailHead {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 8px 12px;
+}
+
+.friendEntryDetailLabel {
+  font-size: 0.85rem;
+  color: var(--muted);
+}
+
+.friendEntryGame {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 8px 16px;
+  padding: 6px 0;
+  font-size: 0.875rem;
+  border-top: 1px solid var(--border);
+}
+
+.friendEntryGameDate, .friendEntryGameMeta {
+  color: var(--muted);
+}
+
+.friendEntryGameMeta {
+  margin-left: auto;
+  font-size: 0.85rem;
+}
+
+@media (max-width: 640px) {
+  .clubNoteWhen,
+  .friendEntryWhen,
+  .friendEntryGameMeta {
+    margin-left: 0;
+  }
+  .friendEntryActions {
+    flex-basis: 100%;
+    margin-left: 0;
+    opacity: 1;
+  }
+}
```

### `apps/client/src/features/friends/ui/FriendsPanel.tsx` — изменён

```diff
@@ -10,6 +10,7 @@ import { ru } from '@/shared/i18n';
 import { type DoorEntry, FriendRequestsList } from './FriendRequestsList';
 import { FriendSearch } from './FriendSearch';
 import { FriendsList } from './FriendsList';
+import styles from './FriendsPanel.module.css';
 import { InviteForm } from './InviteForm';
 
 type Section = 'door' | 'club' | 'awaiting' | 'closed';
@@ -64,20 +65,20 @@ export function FriendsPanel() {
   ];
 
   return (
-    <div className="friends club-book">
+    <div className={`friends ${styles.clubBook}`}>
       {!isEmpty && (
-        <nav className="club-toc" aria-label={ru.friends.bookTitle}>
+        <nav className={styles.clubToc} aria-label={ru.friends.bookTitle}>
           {sections.map((item) => (
             <button
               key={item.key}
-              className="club-toc__item"
+              className={styles.clubTocItem}
               type="button"
               aria-current={section === item.key ? 'location' : undefined}
               aria-controls={`club-${item.key}`}
               onClick={() => setSection(item.key)}
             >
               <span>{item.label}</span>
-              <span className="club-toc__count tnum">{item.count ?? '—'}</span>
+              <span className={`${styles.clubTocCount} tnum`}>{item.count ?? '—'}</span>
             </button>
           ))}
         </nav>
@@ -91,9 +92,9 @@ export function FriendsPanel() {
       )}
 
       {isEmpty ? (
-        <div className="club-empty">
-          <h2 className="club-empty__title">{ru.friends.emptyBookTitle}</h2>
-          <p className="club-empty__text">{ru.friends.emptyBookHint}</p>
+        <div className={styles.clubEmpty}>
+          <h2 className={styles.clubEmptyTitle}>{ru.friends.emptyBookTitle}</h2>
+          <p className={styles.clubEmptyText}>{ru.friends.emptyBookHint}</p>
           <button className="button" type="button" onClick={() => setSearchOpen(true)}>
             {ru.friends.findPlayer}
           </button>
@@ -116,7 +117,7 @@ export function FriendsPanel() {
             />
           )}
           {section === 'closed' && (
-            <section className="club-section" id="club-closed" aria-label={ru.friends.closedList}>
+            <section className={styles.clubSection} id="club-closed" aria-label={ru.friends.closedList}>
               <h2 className="panel__title">{ru.friends.closedList}</h2>
               <p className="room-hint">{ru.friends.closedHint}</p>
             </section>
```

### `apps/client/src/features/friends/ui/InviteForm.tsx` — изменён

```diff
@@ -4,6 +4,8 @@ import { useState } from 'react';
 import { useInvitationActions } from '@/features/friends/model/use-friends';
 import { ru } from '@/shared/i18n';
 
+import styles from './FriendsPanel.module.css';
+
 type Props = {
   target: { id: string; username: string };
   friends: FriendSummaryDto[];
@@ -18,15 +20,15 @@ export function InviteForm({ target, friends, onClose }: Props) {
   const send = useInvitationActions().send;
 
   return (
-    <section className="panel club-invite" aria-label={ru.friends.inviteTitle}>
-      <div className="club-invite__head">
+    <section className={['panel', styles.clubInvite].filter(Boolean).join(" ")} aria-label={ru.friends.inviteTitle}>
+      <div className={styles.clubInviteHead}>
         <h2 className="panel__title">{ru.friends.inviteTitle}</h2>
         <button className="button button--ghost button--small" type="button" onClick={onClose}>
           {ru.common.dismiss}
         </button>
       </div>
       <form
-        className="invite-form"
+        className={styles.inviteForm}
         onSubmit={(event) => {
           event.preventDefault();
           if (!invitee) return;
```

### `apps/client/src/features/game/ui/GameBoardArea.module.css` — новый файл

```diff
@@ -0,0 +1,103 @@
+.boardStage {
+  position: relative;
+  width: 100%;
+}
+
+.boardClock,
+.boardTools {
+  width: 100%;
+}
+
+.boardTools {
+  display: flex;
+  justify-content: flex-end;
+}
+
+.promotionOverlay {
+  position: absolute;
+  left: 50%;
+  bottom: 4%;
+  z-index: 2;
+  width: min(92%, 340px);
+  transform: translateX(-50%);
+  padding: 10px;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 10px;
+  box-shadow: var(--shadow);
+}
+
+.gameStatus {
+  display: flex;
+  align-items: center;
+  gap: 8px;
+  margin: 0;
+  padding: 7px 12px;
+  font-size: 0.875rem;
+  font-weight: 600;
+  color: var(--text);
+  background: var(--surface-alt);
+  border: 1px solid var(--border);
+  border-radius: 999px;
+  width: fit-content;
+  max-width: 100%;
+}
+
+.gameStatusDot {
+  width: 8px;
+  height: 8px;
+  flex: none;
+  border-radius: 50%;
+  background: var(--muted);
+}
+
+.gameStatusActive {
+  background: var(--accent-soft);
+  border-color: var(--accent);
+}
+
+.gameStatusActive .gameStatusDot {
+  background: var(--accent);
+}
+
+.gameStatusDone .gameStatusDot {
+  background: var(--primary);
+}
+
+.gameStatusCheck {
+  color: var(--danger);
+  font-variant-numeric: tabular-nums;
+}
+
+.promotion {
+  display: grid;
+  gap: 8px;
+}
+
+.promotionChoices {
+  display: grid;
+  grid-template-columns: repeat(4, 1fr);
+  gap: 8px;
+}
+
+.promotionPiece {
+  display: grid;
+  gap: 4px;
+  place-items: center;
+  padding: 8px;
+  color: var(--text);
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 10px;
+  cursor: pointer;
+}
+
+.promotionPiece :global(.piece) {
+  width: 34px;
+  height: 34px;
+}
+
+.promotionName {
+  font-size: 0.72rem;
+  color: var(--muted);
+}
```

### `apps/client/src/features/game/ui/GameBoardArea.tsx` — изменён

```diff
@@ -7,8 +7,14 @@ import { Piece } from '@/shared/ui';
 
 import { Board } from './Board';
 import { Clock } from './Clock';
+import styles from './GameBoardArea.module.css';
 
 const PROMOTIONS: PromotionPiece[] = ['q', 'r', 'b', 'n'];
+const STATUS_TONE_CLASS = {
+  active: styles.gameStatusActive,
+  done: styles.gameStatusDone,
+  idle: '',
+} as const;
 
 interface GameBoardAreaProps {
   state: GameStateDto;
@@ -68,15 +74,15 @@ export function GameBoardArea({
 
   return (
     <div className="match-board-column">
-      <p className={`game-status game-status--${effectiveStatusTone}`} role="status">
-        <span className="game-status__dot" aria-hidden="true" />
+      <p className={`${styles.gameStatus} ${STATUS_TONE_CLASS[effectiveStatusTone]}`} role="status">
+        <span className={styles.gameStatusDot} aria-hidden="true" />
         {statusText()}
         {state.isCheck && state.status === 'in_progress' && (
-          <span className="game-status__check">{ru.game.check}</span>
+          <span className={styles.gameStatusCheck}>{ru.game.check}</span>
         )}
       </p>
 
-      <div className="board-clock board-clock--top">
+      <div className={`${styles.boardClock} board-clock--top`}>
         <Clock
           state={state}
           color={topColor}
@@ -87,7 +93,7 @@ export function GameBoardArea({
         />
       </div>
 
-      <div className="board-stage">
+      <div className={styles.boardStage}>
         <Board
           fen={state.fen}
           myColor={myColor}
@@ -104,18 +110,22 @@ export function GameBoardArea({
           onDrop={onDrop}
         />
         {promotion && (
-          <div className="promotion promotion--overlay" role="group" aria-label={ru.game.promotion}>
+          <div
+            className={`${styles.promotion} ${styles.promotionOverlay}`}
+            role="group"
+            aria-label={ru.game.promotion}
+          >
             <p className="field__label">{ru.game.promotion}</p>
-            <div className="promotion__choices">
+            <div className={styles.promotionChoices}>
               {PROMOTIONS.map((piece) => (
                 <button
                   key={piece}
-                  className="promotion__piece"
+                  className={styles.promotionPiece}
                   type="button"
                   onClick={() => onPromotion(promotion, piece)}
                 >
                   <Piece type={piece} color={myColor ?? 'w'} />
-                  <span className="promotion__name">{ru.game.pieces[piece]}</span>
+                  <span className={styles.promotionName}>{ru.game.pieces[piece]}</span>
                 </button>
               ))}
             </div>
@@ -123,7 +133,7 @@ export function GameBoardArea({
         )}
       </div>
 
-      <div className="board-clock board-clock--bottom">
+      <div className={`${styles.boardClock} board-clock--bottom`}>
         <Clock
           state={state}
           color={bottomColor}
@@ -134,7 +144,7 @@ export function GameBoardArea({
         />
       </div>
 
-      <div className="board-tools">
+      <div className={styles.boardTools}>
         <button
           className="button button--ghost button--small"
           type="button"
```

### `apps/client/src/features/game/ui/GameControls.module.css` — новый файл

```diff
@@ -0,0 +1,8 @@
+.actionsGame {
+  padding-top: 12px;
+  border-top: 1px solid var(--border);
+}
+
+.actionsGame :global(.button--danger) {
+  margin-left: auto;
+}
```

### `apps/client/src/features/game/ui/GameControls.tsx` — изменён

```diff
@@ -2,6 +2,8 @@ import type { GameStateDto } from '@chess/shared';
 
 import { ru } from '@/shared/i18n';
 
+import styles from './GameControls.module.css';
+
 interface GameControlsProps {
   state: GameStateDto;
   canAct: boolean;
@@ -22,7 +24,7 @@ export function GameControls({
   if (!canAct) return null;
 
   return (
-    <div className="actions actions--game">
+    <div className={`actions ${styles.actionsGame}`}>
       <button
         className="button button--ghost"
         type="button"
```

### `apps/client/src/features/game/ui/GameView.module.css` — новый файл

```diff
@@ -0,0 +1,14 @@
+.matchCardLive {
+  animation: deal 220ms cubic-bezier(0.2, 0.9, 0.25, 1);
+}
+
+@keyframes deal {
+  from {
+    transform: translateY(6px);
+    opacity: 0.94;
+  }
+  to {
+    transform: none;
+    opacity: 1;
+  }
+}
```

### `apps/client/src/features/game/ui/GameView.tsx` — изменён

```diff
@@ -9,6 +9,7 @@ import { getLocale, ru } from '@/shared/i18n';
 
 import { GameBoardArea } from './GameBoardArea';
 import { GameControls } from './GameControls';
+import styles from './GameView.module.css';
 import { HeldPanel } from './HeldPanel';
 import { MoveList } from './MoveList';
 
@@ -76,7 +77,7 @@ export function GameView({
           </button>
         </p>
       )}
-      <div className="match-card match-card--live">
+      <div className={`match-card ${styles.matchCardLive}`}>
         <GameBoardArea
           state={state}
           myColor={myColor}
```

### `apps/client/src/features/game/ui/HeldPanel.module.css` — новый файл

```diff
@@ -0,0 +1,42 @@
+.heldSlot {
+  display: flex;
+  align-items: center;
+  min-height: 64px;
+  padding: 10px 12px;
+  font-size: 0.9rem;
+  border-top: 1px solid var(--border);
+  border-bottom: 1px solid var(--border);
+}
+
+.heldSlotBody {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: center;
+  gap: 10px;
+  width: 100%;
+  margin: 0;
+}
+
+.heldSlotBodyError {
+  color: var(--danger);
+}
+
+.heldSlotTitle {
+  width: 100%;
+  margin: 0;
+  font-weight: 700;
+}
+
+.heldSlotEmpty {
+  margin: 0;
+  color: var(--muted);
+}
+
+.heldSlotActive {
+  background: var(--accent-soft);
+  border-color: var(--accent);
+}
+
+.heldSlotDone {
+  background: var(--surface-alt);
+}
```

### `apps/client/src/features/game/ui/HeldPanel.tsx` — изменён

```diff
@@ -5,8 +5,16 @@ import { type ReactNode } from 'react';
 import type { Premove } from '@/entities/game';
 import { ru } from '@/shared/i18n';
 
+import styles from './HeldPanel.module.css';
+
 type ConfirmAction = 'resign' | 'draw' | null;
 
+const HELD_TONE_CLASS = {
+  active: styles.heldSlotActive,
+  done: styles.heldSlotDone,
+  idle: '',
+} as const;
+
 interface HeldPanelProps {
   state: GameStateDto;
   drawByMe: boolean;
@@ -52,7 +60,7 @@ export function HeldPanel({
   const body = () => {
     if (confirmAction) {
       return (
-        <div className="held-slot__body" role="alertdialog">
+        <div className={styles.heldSlotBody} role="alertdialog">
           <p>{confirmAction === 'resign' ? ru.game.resignConfirm : ru.game.drawConfirm}</p>
           <div className="actions">
             <button
@@ -78,7 +86,7 @@ export function HeldPanel({
     }
     if (drawByThem) {
       return (
-        <div className="held-slot__body">
+        <div className={styles.heldSlotBody}>
           <p>{ru.game.drawPendingTheirs}</p>
           <div className="actions">
             <button className="button" type="button" onClick={() => onAct(WS_EVENTS.GAME.DRAW_ACCEPT)}>
@@ -97,7 +105,7 @@ export function HeldPanel({
     }
     if (takebackByThem) {
       return (
-        <div className="held-slot__body">
+        <div className={styles.heldSlotBody}>
           <p>{ru.game.takebackPendingTheirs}</p>
           <div className="actions">
             <button
@@ -118,11 +126,11 @@ export function HeldPanel({
         </div>
       );
     }
-    if (drawByMe) return <p className="held-slot__body">{ru.game.drawPendingMine}</p>;
-    if (takebackByMe) return <p className="held-slot__body">{ru.game.takebackPendingMine}</p>;
+    if (drawByMe) return <p className={styles.heldSlotBody}>{ru.game.drawPendingMine}</p>;
+    if (takebackByMe) return <p className={styles.heldSlotBody}>{ru.game.takebackPendingMine}</p>;
     if (planned) {
       return (
-        <div className="held-slot__body">
+        <div className={styles.heldSlotBody}>
           <span>
             {ru.game.premovePlanned}: {planned.from} → {planned.to}
           </span>
@@ -134,8 +142,8 @@ export function HeldPanel({
     }
     if (state.status === 'finished') {
       return (
-        <div className="held-slot__body">
-          <p className="held-slot__title">{resultText()}</p>
+        <div className={styles.heldSlotBody}>
+          <p className={styles.heldSlotTitle}>{resultText()}</p>
           {state.reason && <p className="room-hint">{ru.game.reason[state.reason]}</p>}
           {heldActions}
         </div>
@@ -143,16 +151,16 @@ export function HeldPanel({
     }
     if (illegal) {
       return (
-        <p className="held-slot__body held-slot__body--error" role="status">
+        <p className={`${styles.heldSlotBody} ${styles.heldSlotBodyError}`} role="status">
           {ru.game.illegalMove}
         </p>
       );
     }
-    return <p className="held-slot__empty">{ru.game.heldEmpty}</p>;
+    return <p className={styles.heldSlotEmpty}>{ru.game.heldEmpty}</p>;
   };
 
   return (
-    <div className={`held-slot held-slot--${heldTone}`} aria-live="polite">
+    <div className={`${styles.heldSlot} ${HELD_TONE_CLASS[heldTone]}`} aria-live="polite">
       {body()}
     </div>
   );
```

### `apps/client/src/features/game/ui/MoveList.module.css` — новый файл

```diff
@@ -0,0 +1,53 @@
+.movesBlock {
+  display: grid;
+  gap: 8px;
+}
+
+.moves {
+  max-height: 180px;
+  overflow: auto;
+  margin: 0;
+  padding: 12px;
+  list-style: none;
+  font-size: 0.9rem;
+  font-variant-numeric: tabular-nums;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 10px;
+}
+
+.movesNum {
+  margin-right: 6px;
+  color: var(--muted);
+}
+
+.moves li {
+  padding: 2px 0;
+}
+
+.moves li:last-child {
+  color: var(--text);
+  font-weight: 600;
+}
+
+.moves button {
+  padding: 2px 6px;
+  font: inherit;
+  color: inherit;
+  background: transparent;
+  border: 0;
+  border-radius: 6px;
+  cursor: pointer;
+}
+
+.moves button:hover,
+.moves :global(button.moves__active) {
+  color: var(--primary-text);
+  background: var(--primary);
+}
+
+.moves {
+  background: var(--surface-alt);
+  border: 1px solid var(--border);
+  border-radius: 8px;
+}
```

### `apps/client/src/features/game/ui/MoveList.tsx` — изменён

```diff
@@ -3,6 +3,8 @@ import type { GameStateDto } from '@chess/shared';
 import { formatMove, type Notation } from '@/entities/game';
 import { ru } from '@/shared/i18n';
 
+import styles from './MoveList.module.css';
+
 interface MoveListProps {
   moves: GameStateDto['moves'];
   notation: Notation;
@@ -12,7 +14,7 @@ interface MoveListProps {
 
 export function MoveList({ moves, notation, onNotationChange, russian }: MoveListProps) {
   return (
-    <div className="moves-block">
+    <div className={styles.movesBlock}>
       <div className="moves-head">
         <h3 className="field__label">{ru.game.moves}</h3>
         <div className="notation-toggle" role="group" aria-label={ru.game.notation}>
@@ -35,10 +37,10 @@ export function MoveList({ moves, notation, onNotationChange, russian }: MoveLis
       {moves.length === 0 ? (
         <p className="room-hint">{ru.game.noMoves}</p>
       ) : (
-        <ol className="moves">
+        <ol className={styles.moves}>
           {Array.from({ length: Math.ceil(moves.length / 2) }, (_, index) => (
             <li key={index}>
-              <span className="moves__num">{index + 1}.</span>{' '}
+              <span className={styles.movesNum}>{index + 1}.</span>{' '}
               {moves[index * 2] ? formatMove(moves[index * 2], notation, russian) : ''}{' '}
               {moves[index * 2 + 1] ? formatMove(moves[index * 2 + 1], notation, russian) : ''}
             </li>
```

### `apps/client/src/features/history/ui/HistoryFilters.tsx` — изменён

```diff
@@ -5,6 +5,7 @@ import type { HistoryListParams } from '@/entities/history';
 import { serializeListParams } from '@/features/history/model/journal';
 import { ru } from '@/shared/i18n';
 
+import styles from './HistoryList.module.css';
 import { PgnExportButton } from './HistoryPgnActions';
 
 type Filters = {
@@ -65,12 +66,12 @@ export function HistoryFilters({ params, onApply, onClear, onExportError }: Prop
   };
 
   return (
-    <details className="journal-filter" ref={filtersRef}>
-      <summary className="journal-filter__toggle">
+    <details className={styles.journalFilter} ref={filtersRef}>
+      <summary className={styles.journalFilterToggle}>
         {ru.history.filters}
-        {applied.length > 0 && <span className="journal-filter__count">{applied.length}</span>}
+        {applied.length > 0 && <span className={styles.journalFilterCount}>{applied.length}</span>}
       </summary>
-      <form className="journal-filter__form" onSubmit={apply}>
+      <form className={styles.journalFilterForm} onSubmit={apply}>
         <label className="field">
           <span className="field__label">{ru.history.result}</span>
           <select className="field__input" {...register('result')}>
@@ -109,7 +110,7 @@ export function HistoryFilters({ params, onApply, onClear, onExportError }: Prop
           <span className="field__label">{ru.history.to}</span>
           <input className="field__input" type="date" {...register('to')} />
         </label>
-        <div className="actions journal-filter__actions">
+        <div className={['actions', styles.journalFilterActions].filter(Boolean).join(" ")}>
           <button className="button button--small" type="submit">
             {ru.history.apply}
           </button>
@@ -163,11 +164,11 @@ export function AppliedFilters({ params, onApply, onClear }: AppliedProps) {
   if (applied.length === 0) return null;
 
   return (
-    <ul className="journal-chips" aria-label={ru.history.appliedFilters}>
+    <ul className={styles.journalChips} aria-label={ru.history.appliedFilters}>
       {applied.map((chip) => (
         <li key={chip.key}>
           <button
-            className="journal-chip"
+            className={styles.journalChip}
             type="button"
             aria-label={`${ru.history.removeFilter}: ${chip.label}`}
             onClick={() => removeFilter(chip.key)}
@@ -178,7 +179,7 @@ export function AppliedFilters({ params, onApply, onClear }: AppliedProps) {
         </li>
       ))}
       <li>
-        <button className="journal-chip journal-chip--reset" type="button" onClick={onClear}>
+        <button className={[styles.journalChip, styles.journalChipReset].filter(Boolean).join(" ")} type="button" onClick={onClear}>
           {ru.history.resetAll}
         </button>
       </li>
```

### `apps/client/src/features/history/ui/HistoryGames.tsx` — изменён

```diff
@@ -7,6 +7,8 @@ import { groupByMonth, serializeListParams, shortDate } from '@/features/history
 import { useHistoryPages } from '@/features/history/model/use-history';
 import { getLocale, ru } from '@/shared/i18n';
 
+import styles from './HistoryList.module.css';
+
 type Props = {
   list: ReturnType<typeof useHistoryPages>;
   params: HistoryListParams;
@@ -39,9 +41,9 @@ export function HistoryGames({ list, params, onPageChange, importRef }: Props) {
       {error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}
 
       {data && items.length === 0 && !isLoading && (
-        <section className="journal-blank">
-          <h2 className="journal-blank__title">{ru.history.emptyTitle}</h2>
-          <p className="journal-blank__hint">{ru.history.emptyHint}</p>
+        <section className={styles.journalBlank}>
+          <h2 className={styles.journalBlankTitle}>{ru.history.emptyTitle}</h2>
+          <p className={styles.journalBlankHint}>{ru.history.emptyHint}</p>
           <div className="actions">
             <Link className="button" to="/room">
               {ru.history.playGame}
@@ -60,33 +62,33 @@ export function HistoryGames({ list, params, onPageChange, importRef }: Props) {
       )}
 
       {data && items.length > 0 && (
-        <div className="journal-games">
+        <div className={styles.journalGames}>
           {groups.map((group) => (
-            <section className="journal-month" key={group.key}>
-              <h2 className="journal-month__label">{group.label}</h2>
-              <div className="journal-month__entries">
+            <section className={styles.journalMonth} key={group.key}>
+              <h2 className={styles.journalMonthLabel}>{group.label}</h2>
+              <div className={styles.journalMonthEntries}>
                 {group.items.map((game, index) => (
                   <Link
                     className={`journal-game journal-game--${game.result}${index === 0 ? ' journal-game--lead' : ''}`}
                     key={game.id}
                     to={detailPath(game.id)}
                   >
-                    <time className="journal-game__date" dateTime={game.startedAt}>
+                    <time className={styles.journalGameDate} dateTime={game.startedAt}>
                       {shortDate(game.startedAt)}
                     </time>
-                    <span className="journal-game__body">
-                      <span className="journal-game__top">
-                        <strong className="journal-game__opponent">{opponentName(game)}</strong>
+                    <span className={styles.journalGameBody}>
+                      <span className={styles.journalGameTop}>
+                        <strong className={styles.journalGameOpponent}>{opponentName(game)}</strong>
                         <span className={`journal-game__result journal-game__result--${game.result}`}>
                           {ru.history[game.result]}
                         </span>
                       </span>
-                      <span className="journal-game__meta">
+                      <span className={styles.journalGameMeta}>
                         {game.myColor === 'w' ? ru.room.white : ru.room.black} ·{' '}
                         {game.category ? ru.profile[game.category] : '—'} · {game.plies}{' '}
                         {ru.history.plies}
                         {game.isImported && (
-                          <span className="journal-game__imported"> · {ru.history.importedNote}</span>
+                          <span className={styles.journalGameImported}> · {ru.history.importedNote}</span>
                         )}
                       </span>
                     </span>
@@ -97,7 +99,7 @@ export function HistoryGames({ list, params, onPageChange, importRef }: Props) {
           ))}
           {hasNextPage && (
             <button
-              className="button button--ghost journal-more"
+              className={['button', 'button--ghost', styles.journalMore].filter(Boolean).join(" ")}
               type="button"
               disabled={isFetchingNextPage}
               onClick={() => onPageChange(page + 1)}
@@ -109,4 +111,4 @@ export function HistoryGames({ list, params, onPageChange, importRef }: Props) {
       )}
     </>
   );
-}
+}
\ No newline at end of file
```

### `apps/client/src/features/history/ui/HistoryList.module.css` — новый файл

```diff
@@ -0,0 +1,418 @@
+.journalGamesPage {
+  display: grid;
+  gap: 20px;
+}
+
+.journalToolbar {
+  display: grid;
+  grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
+  align-items: start;
+  gap: 12px;
+}
+
+.journalFilterToggle,
+.journalImportToggle {
+  display: inline-flex;
+  align-items: center;
+  gap: 8px;
+  padding: 10px 14px;
+  font-weight: 600;
+  color: var(--text);
+  cursor: pointer;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 10px;
+}
+
+.journalFilterToggle:hover,
+.journalImportToggle:hover {
+  background: var(--surface-alt);
+}
+
+.journalFilter[open] > .journalFilterToggle,
+.journalImport[open] > .journalImportToggle {
+  background: var(--accent-soft);
+  border-color: var(--accent);
+}
+
+.journalFilterCount {
+  min-width: 20px;
+  padding: 0 6px;
+  font-size: 0.78rem;
+  text-align: center;
+  font-variant-numeric: tabular-nums;
+  color: var(--text);
+  background: var(--surface);
+  border: 1px solid var(--accent);
+  border-radius: 999px;
+}
+
+.journalFilterForm,
+.journalImportBody {
+  display: grid;
+  gap: 12px;
+  margin-top: 8px;
+  padding: 16px;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 12px;
+}
+
+.journalFilterForm {
+  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
+}
+
+.journalFilterActions {
+  grid-column: 1 / -1;
+}
+
+.journalImportText {
+  min-height: 88px;
+  resize: vertical;
+  font-size: 0.85rem;
+}
+
+.journalFilterToggle::after,
+.journalImportToggle::after {
+  content: '';
+  width: 6px;
+  height: 6px;
+  margin-left: auto;
+  border-right: 2px solid var(--accent);
+  border-bottom: 2px solid var(--accent);
+  transform: rotate(45deg) translateY(-2px);
+}
+
+.journalFilter[open] > .journalFilterToggle::after,
+.journalImport[open] > .journalImportToggle::after {
+  transform: rotate(225deg) translateY(-2px);
+}
+
+.journalChips {
+  display: flex;
+  gap: 8px;
+  margin: 0;
+  padding: 2px 0;
+  list-style: none;
+  overflow-x: auto;
+}
+
+.journalChip {
+  display: inline-flex;
+  align-items: center;
+  gap: 8px;
+  padding: 5px 10px;
+  font-size: 0.85rem;
+  white-space: nowrap;
+  color: var(--text);
+  background: var(--accent-soft);
+  border: 1px solid var(--accent);
+  border-radius: 999px;
+  cursor: pointer;
+}
+
+.journalChip:hover {
+  background: var(--surface-alt);
+}
+
+.journalChipReset {
+  color: var(--muted);
+  background: transparent;
+  border-color: var(--border);
+}
+
+.journalGames {
+  display: grid;
+  gap: 28px;
+}
+
+.journalMonth {
+  display: grid;
+  gap: 6px;
+}
+
+.journalMonthLabel {
+  font-size: 1.15rem;
+  font-weight: 600;
+  letter-spacing: -0.01em;
+}
+
+.journalMonthEntries {
+  display: grid;
+}
+
+.journalGame {
+  display: grid;
+  grid-template-columns: 88px minmax(0, 1fr);
+  gap: 16px;
+  padding: 12px 8px;
+  color: var(--text);
+  text-decoration: none;
+  border-bottom: 1px solid var(--border);
+}
+
+.journalGame:hover {
+  text-decoration: none;
+  background: var(--surface-alt);
+}
+
+.journalGameLead {
+  padding-top: 16px;
+  padding-bottom: 14px;
+  border-top: 1px solid var(--border);
+}
+
+.journalGameDate {
+  font-size: 0.9rem;
+  font-variant-numeric: tabular-nums;
+  color: var(--muted);
+}
+
+.journalGameBody {
+  display: grid;
+  gap: 2px;
+  min-width: 0;
+}
+
+.journalGameTop {
+  display: flex;
+  flex-wrap: wrap;
+  align-items: baseline;
+  justify-content: space-between;
+  gap: 4px 16px;
+}
+
+.journalGameOpponent {
+  font-weight: 500;
+}
+
+.journalGameLead .journalGameOpponent {
+  font-weight: 600;
+}
+
+.journalGameResult {
+  font-size: 0.9rem;
+  font-weight: 600;
+}
+
+.journalGameResult--win {
+  color: var(--success);
+}
+
+.journalGameResult--loss {
+  color: var(--danger);
+}
+
+.journalGameResult--draw {
+  color: var(--text);
+}
+
+.journalGameMeta {
+  font-size: 0.85rem;
+  font-variant-numeric: tabular-nums;
+  color: var(--muted);
+}
+
+.journalGameImported {
+  font-style: italic;
+}
+
+.journalMore {
+  justify-self: start;
+}
+
+.journalBlank {
+  display: grid;
+  gap: 12px;
+  padding: 48px 16px;
+  text-align: center;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 16px;
+}
+
+.journalBlankTitle {
+  font-size: 1.15rem;
+  font-weight: 600;
+}
+
+.journalBlankHint {
+  color: var(--muted);
+}
+
+.journalBlank :global(.actions) {
+  justify-content: center;
+}
+
+.journalDetailHead {
+  grid-column: 1 / -1;
+  display: flex;
+  flex-wrap: wrap;
+  align-items: start;
+  justify-content: space-between;
+  gap: 12px 24px;
+  padding-bottom: 14px;
+  border-bottom: 1px solid var(--border);
+}
+
+.journalDetailHeadline {
+  display: grid;
+  gap: 4px;
+}
+
+.journalDetailTitle {
+  font-size: 1.15rem;
+  font-weight: 600;
+}
+
+.journalDetailMeta {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 4px 16px;
+  font-size: 0.875rem;
+  color: var(--muted);
+}
+
+.journalDetailDate,
+.journalDetailControl {
+  font-variant-numeric: tabular-nums;
+}
+
+.journalDetailResult {
+  font-weight: 600;
+}
+
+.journalDetailResult--win {
+  color: var(--success);
+}
+
+.journalDetailResult--loss {
+  color: var(--danger);
+}
+
+.journalDetailResult--draw {
+  color: var(--text);
+}
+
+.journalDetailNav {
+  display: flex;
+  gap: 8px;
+  align-items: center;
+}
+
+.journalDetailFinal {
+  display: grid;
+  gap: 4px;
+  font-size: 0.85rem;
+  color: var(--muted);
+}
+
+.journalDetailFinalLabel {
+  font-size: 0.75rem;
+  letter-spacing: 0.06em;
+  text-transform: uppercase;
+}
+
+.journalDetailFinalClock {
+  display: flex;
+  align-items: center;
+  gap: 8px;
+  color: var(--text);
+}
+
+.journalDetailFinalClock strong {
+  margin-left: auto;
+  font-variant-numeric: tabular-nums;
+}
+
+.journalDetailSwatch {
+  width: 10px;
+  height: 10px;
+  background: var(--board-light);
+  border: 1px solid var(--border);
+  border-radius: 50%;
+}
+
+.journalDetailSwatchBlack {
+  background: var(--board-dark);
+}
+
+.journalDetailArrow {
+  stroke: var(--accent);
+  stroke-width: 2.5;
+  stroke-linecap: round;
+}
+
+.journalDetailArrowHead {
+  fill: var(--accent);
+}
+
+.journalMoves {
+  display: grid;
+  gap: 2px;
+  max-height: 320px;
+  overflow: auto;
+  padding: 8px;
+  font-size: 0.9rem;
+  font-variant-numeric: tabular-nums;
+  background: var(--surface);
+  border: 1px solid var(--border);
+  border-radius: 10px;
+}
+
+.journalMoves button {
+  padding: 4px 8px;
+  font: inherit;
+  color: inherit;
+  text-align: left;
+  background: transparent;
+  border: 0;
+  border-radius: 6px;
+  cursor: pointer;
+}
+
+.journalMoves button:hover {
+  background: var(--surface-alt);
+}
+
+.journalMoves button.journalMovesActive {
+  font-weight: 700;
+  color: var(--text);
+  background: var(--accent-soft);
+  box-shadow: inset 0 0 0 1px var(--accent);
+}
+
+@media (max-width: 720px) {
+  .journalToolbar,
+  .journalFilterForm {
+    grid-template-columns: 1fr;
+  }
+
+  .journalChips {
+    flex-wrap: nowrap;
+  }
+
+  .journalChip {
+    flex: 0 0 auto;
+  }
+
+  .journalGame {
+    grid-template-columns: 56px minmax(0, 1fr);
+    gap: 12px;
+    padding: 10px 4px;
+  }
+
+  .journalGameTop {
+    flex-wrap: nowrap;
+  }
+
+  .journalGameOpponent {
+    overflow: hidden;
+    text-overflow: ellipsis;
+    white-space: nowrap;
+  }
+
+  .journalDetailNav {
+    width: 100%;
+  }
+}
```

### `apps/client/src/features/history/ui/HistoryList.tsx` — изменён

```diff
@@ -6,6 +6,7 @@ import { useHistoryPages } from '@/features/history/model/use-history';
 
 import { AppliedFilters, HistoryFilters } from './HistoryFilters';
 import { HistoryGames } from './HistoryGames';
+import styles from './HistoryList.module.css';
 import { HistoryImport } from './HistoryPgnActions';
 
 export function HistoryList() {
@@ -30,8 +31,8 @@ export function HistoryList() {
     setSearchParams(serializeListParams({ ...params, page: next }));
 
   return (
-    <div className="journal-games-page">
-      <div className="journal-toolbar">
+    <div className={styles.journalGamesPage}>
+      <div className={styles.journalToolbar}>
         <HistoryFilters
           params={params}
           onApply={onApply}
@@ -47,4 +48,4 @@ export function HistoryList() {
       <HistoryGames list={list} params={params} onPageChange={onPageChange} importRef={importRef} />
     </div>
   );
-}
+}
\ No newline at end of file
```

### `apps/client/src/features/history/ui/HistoryPgnActions.tsx` — изменён

```diff
@@ -4,6 +4,8 @@ import { exportAllPgn, type HistoryListParams } from '@/entities/history';
 import { useImportPgn } from '@/features/history/model/use-history';
 import { ru } from '@/shared/i18n';
 
+import styles from './HistoryList.module.css';
+
 function download(text: string, name: string): void {
   const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
   const anchor = document.createElement('a');
@@ -43,11 +45,11 @@ export function HistoryImport({ importRef }: ImportProps) {
   const importing = useImportPgn();
 
   return (
-    <details className="journal-import" ref={importRef}>
-      <summary className="journal-import__toggle">{ru.history.importTitle}</summary>
-      <div className="journal-import__body">
+    <details className={styles.journalImport} ref={importRef}>
+      <summary className={styles.journalImportToggle}>{ru.history.importTitle}</summary>
+      <div className={styles.journalImportBody}>
         <textarea
-          className="field__input journal-import__text"
+          className={['field__input', styles.journalImportText].filter(Boolean).join(" ")}
           value={pgn}
           onChange={(event) => setPgn(event.target.value)}
           placeholder={ru.history.importHint}
```

### `apps/client/src/features/history/ui/HistoryViewer.tsx` — изменён

```diff
@@ -15,6 +15,8 @@ import { useHistory } from '@/features/history/model/use-history';
 import { getLocale, ru } from '@/shared/i18n';
 import { Piece } from '@/shared/ui';
 
+import styles from './HistoryList.module.css';
+
 const STANDARD_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
 const SPEEDS = [
   { label: '0.5×', ms: 2000 },
@@ -162,18 +164,18 @@ export function HistoryViewer({ detail, back }: HistoryViewerProps) {
   };
 
   return (
-    <div className="journal-detail match-card">
-      <div className="journal-detail__head">
-        <div className="journal-detail__headline">
-          <h2 className="journal-detail__title">{ru.history.record}</h2>
-          <p className="journal-detail__meta">
-            <time className="journal-detail__date" dateTime={detail.startedAt}>
+    <div className="match-card">
+      <div className={styles.journalDetailHead}>
+        <div className={styles.journalDetailHeadline}>
+          <h2 className={styles.journalDetailTitle}>{ru.history.record}</h2>
+          <p className={styles.journalDetailMeta}>
+            <time className={styles.journalDetailDate} dateTime={detail.startedAt}>
               {detail.startedAt?.slice(0, 10) ?? ru.history.undated}
             </time>
-            <span className={`journal-detail__result journal-detail__result--${detail.result}`}>
+            <span className={`${styles.journalDetailResult} ${styles[`journalDetailResult--${detail.result}`] ?? ''}`}>
               {ru.history[detail.result]}
             </span>
-            <span className="journal-detail__control">
+            <span className={styles.journalDetailControl}>
               {ru.history.timeControl}:{' '}
               {detail.timeControl
                 ? `${detail.timeControl.minutes}+${detail.timeControl.incrementSeconds}`
@@ -181,7 +183,7 @@ export function HistoryViewer({ detail, back }: HistoryViewerProps) {
             </span>
           </p>
         </div>
-        <div className="journal-detail__nav" role="group" aria-label={ru.history.recordNav}>
+        <div className={styles.journalDetailNav} role="group" aria-label={ru.history.recordNav}>
           <button
             className="button button--ghost button--small"
             type="button"
@@ -251,11 +253,11 @@ export function HistoryViewer({ detail, back }: HistoryViewerProps) {
                     markerHeight="5"
                     orient="auto"
                   >
-                    <path className="journal-detail__arrow-head" d="M 0 0 L 10 5 L 0 10 z" />
+                    <path className={styles.journalDetailArrowHead} d="M 0 0 L 10 5 L 0 10 z" />
                   </marker>
                 </defs>
                 <line
-                  className="journal-detail__arrow"
+                  className={styles.journalDetailArrow}
                   x1={start.x}
                   y1={start.y}
                   x2={end.x}
@@ -266,15 +268,15 @@ export function HistoryViewer({ detail, back }: HistoryViewerProps) {
             )}
           </svg>
         </div>
-        <p className="journal-detail__final">
-          <span className="journal-detail__final-label">{ru.history.finalTime}</span>
-          <span className="journal-detail__final-clock">
-            <span className="journal-detail__swatch" />
+        <p className={styles.journalDetailFinal}>
+          <span className={styles.journalDetailFinalLabel}>{ru.history.finalTime}</span>
+          <span className={styles.journalDetailFinalClock}>
+            <span className={styles.journalDetailSwatch} />
             {detail.whiteName ?? detail.whitePlayerId}
             <strong>{formatClock(clockFor('w'))}</strong>
           </span>
-          <span className="journal-detail__final-clock">
-            <span className="journal-detail__swatch journal-detail__swatch--black" />
+          <span className={styles.journalDetailFinalClock}>
+            <span className={[styles.journalDetailSwatch, styles.journalDetailSwatchBlack].filter(Boolean).join(" ")} />
             {detail.blackName ?? detail.blackPlayerId}
             <strong>{formatClock(clockFor('b'))}</strong>
           </span>
@@ -365,7 +367,7 @@ export function HistoryViewer({ detail, back }: HistoryViewerProps) {
             </button>
           </div>
         </div>
-        <ol className="journal-moves">
+        <ol className={styles.journalMoves}>
           {moves.map((move, index) => (
             <li key={move.halfmove}>
               <button
@@ -398,4 +400,4 @@ export function HistoryViewer({ detail, back }: HistoryViewerProps) {
       </div>
     </div>
   );
-}
+}
\ No newline at end of file
```

### `apps/client/src/index.css` — изменён

```diff
@@ -297,18 +297,19 @@ select {
 }
 
 @media (max-width: 760px) {
-  .auth-card--invitation {
+
+.auth-card--invitation {
     grid-template-columns: 1fr;
   }
 
-  .auth-card__note {
+.auth-card__note {
     gap: 16px;
     padding: 24px;
     border-right: 0;
     border-bottom: 1px solid var(--border);
   }
 
-  .auth-card__sheet {
+.auth-card__sheet {
     padding: 24px;
   }
 }
@@ -778,21 +779,22 @@ select {
 }
 
 @media (max-width: 900px) {
-  .header__crumb {
+
+.header__crumb {
     display: none;
   }
 
   .home-canvas,
   .home-routes__group--table,
-  .home-routes__group--desk {
+.home-routes__group--desk {
     grid-template-columns: 1fr;
   }
 
-  .home-route--wide {
+.home-route--wide {
     grid-column: auto;
   }
 
-  .home-hero {
+.home-hero {
     padding: 16px 0;
   }
 }
@@ -969,12 +971,13 @@ select {
 }
 
 @media (max-width: 900px) {
-  .profile-stats {
+
+.profile-stats {
     grid-template-columns: repeat(2, minmax(0, 1fr));
   }
 
   .profile-colors,
-  .sheet-fields {
+.sheet-fields {
     grid-template-columns: 1fr;
   }
 }
@@ -1044,20 +1047,7 @@ select {
   grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
 }
 
-.match-card--live {
-  animation: deal 220ms cubic-bezier(0.2, 0.9, 0.25, 1);
-}
 
-@keyframes deal {
-  from {
-    transform: translateY(6px);
-    opacity: 0.94;
-  }
-  to {
-    transform: none;
-    opacity: 1;
-  }
-}
 
 .room-hub {
   grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
@@ -1091,11 +1081,12 @@ select {
 }
 
 @media (max-width: 900px) {
-  .room-hub {
+
+.room-hub {
     grid-template-columns: 1fr;
   }
 
-  .room-hub__join {
+.room-hub__join {
     padding: 16px 0 0;
     border-top: 1px solid var(--border);
     border-left: 0;
@@ -1109,34 +1100,10 @@ select {
   min-width: 0;
 }
 
-.board-stage {
-  position: relative;
-  width: 100%;
-}
 
 .board-clock,
-.board-tools {
-  width: 100%;
-}
 
-.board-tools {
-  display: flex;
-  justify-content: flex-end;
-}
 
-.promotion--overlay {
-  position: absolute;
-  left: 50%;
-  bottom: 4%;
-  z-index: 2;
-  width: min(92%, 340px);
-  transform: translateX(-50%);
-  padding: 10px;
-  background: var(--surface);
-  border: 1px solid var(--border);
-  border-radius: 10px;
-  box-shadow: var(--shadow);
-}
 
 .match-board .square:disabled {
   cursor: default;
@@ -1317,47 +1284,11 @@ select {
   --piece-stroke: #e8dfc6;
 }
 
-.game-status {
-  display: flex;
-  align-items: center;
-  gap: 8px;
-  margin: 0;
-  padding: 7px 12px;
-  font-size: 0.875rem;
-  font-weight: 600;
-  color: var(--text);
-  background: var(--surface-alt);
-  border: 1px solid var(--border);
-  border-radius: 999px;
-  width: fit-content;
-  max-width: 100%;
-}
 
-.game-status__dot {
-  width: 8px;
-  height: 8px;
-  flex: none;
-  border-radius: 50%;
-  background: var(--muted);
-}
 
-.game-status--active {
-  background: var(--accent-soft);
-  border-color: var(--accent);
-}
 
-.game-status--active .game-status__dot {
-  background: var(--accent);
-}
 
-.game-status--done .game-status__dot {
-  background: var(--primary);
-}
 
-.game-status__check {
-  color: var(--danger);
-  font-variant-numeric: tabular-nums;
-}
 
 .clocks {
   display: grid;
@@ -1443,48 +1374,12 @@ select {
   background: var(--surface-alt);
 }
 
-.held-slot {
-  display: flex;
-  align-items: center;
-  min-height: 64px;
-  padding: 10px 12px;
-  font-size: 0.9rem;
-  border-top: 1px solid var(--border);
-  border-bottom: 1px solid var(--border);
-}
 
-.held-slot__body {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: center;
-  gap: 10px;
-  width: 100%;
-  margin: 0;
-}
 
-.held-slot__body--error {
-  color: var(--danger);
-}
 
-.held-slot__title {
-  width: 100%;
-  margin: 0;
-  font-weight: 700;
-}
 
-.held-slot__empty {
-  margin: 0;
-  color: var(--muted);
-}
 
-.held-slot--active {
-  background: var(--accent-soft);
-  border-color: var(--accent);
-}
 
-.held-slot--done {
-  background: var(--surface-alt);
-}
 
 .seat-column {
   display: grid;
@@ -1537,10 +1432,6 @@ select {
   font-variant-numeric: tabular-nums;
 }
 
-.moves-block {
-  display: grid;
-  gap: 8px;
-}
 
 .moves {
   max-height: 180px;
@@ -1555,10 +1446,6 @@ select {
   border-radius: 10px;
 }
 
-.moves__num {
-  margin-right: 6px;
-  color: var(--muted);
-}
 
 .moves li {
   padding: 2px 0;
@@ -1569,12 +1456,8 @@ select {
   font-weight: 600;
 }
 
-.actions--game {
-  padding-top: 12px;
-  border-top: 1px solid var(--border);
-}
 
-.actions--game .button--danger {
+.button--danger {
   margin-left: auto;
 }
 
@@ -1610,38 +1493,14 @@ select {
   background: var(--accent-soft);
 }
 
-.promotion {
-  display: grid;
-  gap: 8px;
-}
 
-.promotion__choices {
-  display: grid;
-  grid-template-columns: repeat(4, 1fr);
-  gap: 8px;
-}
 
-.promotion__piece {
-  display: grid;
-  gap: 4px;
-  place-items: center;
-  padding: 8px;
-  color: var(--text);
-  background: var(--surface);
-  border: 1px solid var(--border);
-  border-radius: 10px;
-  cursor: pointer;
-}
 
-.promotion__piece .piece {
+.piece {
   width: 34px;
   height: 34px;
 }
 
-.promotion__name {
-  font-size: 0.72rem;
-  color: var(--muted);
-}
 
 .room-actions {
   display: grid;
@@ -1649,8 +1508,9 @@ select {
 }
 
 @media (max-width: 900px) {
+
   .match-card,
-  .match-card--setup {
+.match-card--setup {
     grid-template-columns: 1fr;
   }
 }
@@ -1666,12 +1526,6 @@ select {
   flex-direction: row;
 }
 
-.invite-form {
-  display: grid;
-  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
-  gap: 12px;
-  align-items: end;
-}
 
 .speed-select {
   display: inline-flex;
@@ -1737,423 +1591,86 @@ select {
 }
 
 /* Game journal: paper ledger, brass only for active state. */
-.journal-games-page {
-  display: grid;
-  gap: 20px;
-}
 
-.journal-toolbar {
-  display: grid;
-  grid-template-columns: minmax(0, 1fr) minmax(280px, 360px);
-  align-items: start;
-  gap: 12px;
-}
 
 .journal-filter__toggle,
-.journal-import__toggle {
-  display: inline-flex;
-  align-items: center;
-  gap: 8px;
-  padding: 10px 14px;
-  font-weight: 600;
-  color: var(--text);
-  cursor: pointer;
-  background: var(--surface);
-  border: 1px solid var(--border);
-  border-radius: 10px;
-}
 
 .journal-filter__toggle:hover,
-.journal-import__toggle:hover {
-  background: var(--surface-alt);
-}
 
 .journal-filter[open] > .journal-filter__toggle,
-.journal-import[open] > .journal-import__toggle {
-  background: var(--accent-soft);
-  border-color: var(--accent);
-}
 
-.journal-filter__count {
-  min-width: 20px;
-  padding: 0 6px;
-  font-size: 0.78rem;
-  text-align: center;
-  font-variant-numeric: tabular-nums;
-  color: var(--text);
-  background: var(--surface);
-  border: 1px solid var(--accent);
-  border-radius: 999px;
-}
 
 .journal-filter__form,
-.journal-import__body {
-  display: grid;
-  gap: 12px;
-  margin-top: 8px;
-  padding: 16px;
-  background: var(--surface);
-  border: 1px solid var(--border);
-  border-radius: 12px;
-}
 
-.journal-filter__form {
-  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
-}
 
-.journal-filter__actions {
-  grid-column: 1 / -1;
-}
 
-.journal-import__text {
-  min-height: 88px;
-  resize: vertical;
-  font-size: 0.85rem;
-}
 
 .journal-filter__toggle::after,
-.journal-import__toggle::after {
-  content: '';
-  width: 6px;
-  height: 6px;
-  margin-left: auto;
-  border-right: 2px solid var(--accent);
-  border-bottom: 2px solid var(--accent);
-  transform: rotate(45deg) translateY(-2px);
-}
 
 .journal-filter[open] > .journal-filter__toggle::after,
-.journal-import[open] > .journal-import__toggle::after {
-  transform: rotate(225deg) translateY(-2px);
-}
 
-.journal-chips {
-  display: flex;
-  gap: 8px;
-  margin: 0;
-  padding: 2px 0;
-  list-style: none;
-  overflow-x: auto;
-}
 
-.journal-chip {
-  display: inline-flex;
-  align-items: center;
-  gap: 8px;
-  padding: 5px 10px;
-  font-size: 0.85rem;
-  white-space: nowrap;
-  color: var(--text);
-  background: var(--accent-soft);
-  border: 1px solid var(--accent);
-  border-radius: 999px;
-  cursor: pointer;
-}
 
-.journal-chip:hover {
-  background: var(--surface-alt);
-}
 
-.journal-chip--reset {
-  color: var(--muted);
-  background: transparent;
-  border-color: var(--border);
-}
 
-.journal-games {
-  display: grid;
-  gap: 28px;
-}
 
-.journal-month {
-  display: grid;
-  gap: 6px;
-}
 
-.journal-month__label {
-  font-size: 1.15rem;
-  font-weight: 600;
-  letter-spacing: -0.01em;
-}
 
-.journal-month__entries {
-  display: grid;
-}
 
-.journal-game {
-  display: grid;
-  grid-template-columns: 88px minmax(0, 1fr);
-  gap: 16px;
-  padding: 12px 8px;
-  color: var(--text);
-  text-decoration: none;
-  border-bottom: 1px solid var(--border);
-}
 
-.journal-game:hover {
-  text-decoration: none;
-  background: var(--surface-alt);
-}
 
-.journal-game--lead {
-  padding-top: 16px;
-  padding-bottom: 14px;
-  border-top: 1px solid var(--border);
-}
 
-.journal-game__date {
-  font-size: 0.9rem;
-  font-variant-numeric: tabular-nums;
-  color: var(--muted);
-}
 
-.journal-game__body {
-  display: grid;
-  gap: 2px;
-  min-width: 0;
-}
 
-.journal-game__top {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: baseline;
-  justify-content: space-between;
-  gap: 4px 16px;
-}
 
-.journal-game__opponent {
-  font-weight: 500;
-}
 
-.journal-game--lead .journal-game__opponent {
-  font-weight: 600;
-}
 
-.journal-game__result {
-  font-size: 0.9rem;
-  font-weight: 600;
-}
 
-.journal-game__result--win {
-  color: var(--success);
-}
 
-.journal-game__result--loss {
-  color: var(--danger);
-}
 
-.journal-game__result--draw {
-  color: var(--text);
-}
 
-.journal-game__meta {
-  font-size: 0.85rem;
-  font-variant-numeric: tabular-nums;
-  color: var(--muted);
-}
 
-.journal-game__imported {
-  font-style: italic;
-}
 
-.journal-more {
-  justify-self: start;
+
+
+
+
+.actions {
+  justify-content: center;
 }
 
-.journal-blank {
-  display: grid;
-  gap: 12px;
-  padding: 48px 16px;
-  text-align: center;
-  background: var(--surface);
-  border: 1px solid var(--border);
-  border-radius: 16px;
-}
-
-.journal-blank__title {
-  font-size: 1.15rem;
-  font-weight: 600;
-}
-
-.journal-blank__hint {
-  color: var(--muted);
-}
-
-.journal-blank .actions {
-  justify-content: center;
-}
-
-.journal-detail__head {
-  grid-column: 1 / -1;
-  display: flex;
-  flex-wrap: wrap;
-  align-items: start;
-  justify-content: space-between;
-  gap: 12px 24px;
-  padding-bottom: 14px;
-  border-bottom: 1px solid var(--border);
-}
 
-.journal-detail__headline {
-  display: grid;
-  gap: 4px;
-}
 
-.journal-detail__title {
-  font-size: 1.15rem;
-  font-weight: 600;
-}
 
-.journal-detail__meta {
-  display: flex;
-  flex-wrap: wrap;
-  gap: 4px 16px;
-  font-size: 0.875rem;
-  color: var(--muted);
-}
 
 .journal-detail__date,
-.journal-detail__control {
-  font-variant-numeric: tabular-nums;
-}
 
-.journal-detail__result {
-  font-weight: 600;
-}
 
-.journal-detail__result--win {
-  color: var(--success);
-}
 
-.journal-detail__result--loss {
-  color: var(--danger);
-}
 
-.journal-detail__result--draw {
-  color: var(--text);
-}
 
-.journal-detail__nav {
-  display: flex;
-  gap: 8px;
-  align-items: center;
-}
 
-.journal-detail__final {
-  display: grid;
-  gap: 4px;
-  font-size: 0.85rem;
-  color: var(--muted);
-}
 
-.journal-detail__final-label {
-  font-size: 0.75rem;
-  letter-spacing: 0.06em;
-  text-transform: uppercase;
-}
 
-.journal-detail__final-clock {
-  display: flex;
-  align-items: center;
-  gap: 8px;
-  color: var(--text);
-}
 
-.journal-detail__final-clock strong {
-  margin-left: auto;
-  font-variant-numeric: tabular-nums;
-}
 
-.journal-detail__swatch {
-  width: 10px;
-  height: 10px;
-  background: var(--board-light);
-  border: 1px solid var(--border);
-  border-radius: 50%;
-}
 
-.journal-detail__swatch--black {
-  background: var(--board-dark);
-}
 
-.journal-detail__arrow {
-  stroke: var(--accent);
-  stroke-width: 2.5;
-  stroke-linecap: round;
-}
 
-.journal-detail__arrow-head {
-  fill: var(--accent);
-}
 
-.journal-moves {
-  display: grid;
-  gap: 2px;
-  max-height: 320px;
-  overflow: auto;
-  padding: 8px;
-  font-size: 0.9rem;
-  font-variant-numeric: tabular-nums;
-  background: var(--surface);
-  border: 1px solid var(--border);
-  border-radius: 10px;
-}
 
-.journal-moves button {
-  padding: 4px 8px;
-  font: inherit;
-  color: inherit;
-  text-align: left;
-  background: transparent;
-  border: 0;
-  border-radius: 6px;
-  cursor: pointer;
-}
 
-.journal-moves button:hover {
-  background: var(--surface-alt);
-}
 
-.journal-moves button.journal-moves__active {
-  font-weight: 700;
-  color: var(--text);
-  background: var(--accent-soft);
-  box-shadow: inset 0 0 0 1px var(--accent);
-}
 
 @media (max-width: 720px) {
+
   .journal-toolbar,
-  .journal-filter__form {
-    grid-template-columns: 1fr;
-  }
 
-  .journal-chips {
-    flex-wrap: nowrap;
-  }
 
-  .journal-chip {
-    flex: 0 0 auto;
-  }
 
-  .journal-game {
-    grid-template-columns: 56px minmax(0, 1fr);
-    gap: 12px;
-    padding: 10px 4px;
-  }
 
-  .journal-game__top {
-    flex-wrap: nowrap;
-  }
 
-  .journal-game__opponent {
-    overflow: hidden;
-    text-overflow: ellipsis;
-    white-space: nowrap;
-  }
 
-  .journal-detail__nav {
-    width: 100%;
-  }
 }
 
 .friend-row__name {
@@ -2285,13 +1802,6 @@ select {
   padding: 6px 8px;
 }
 
-.admin-ledger-skeleton {
-  display: inline-block;
-  width: 40px;
-  height: 1em;
-  border-radius: 6px;
-  background: var(--surface-alt);
-}
 
 .admin-ledger-canvas {
   display: grid;
@@ -2371,15 +1881,6 @@ select {
 
 .admin-ledger-head,
 .admin-ledger-row,
-.skeleton-row {
-  display: grid;
-  grid-template-columns: minmax(0, 1fr) 130px minmax(0, auto);
-  align-items: center;
-  gap: 16px;
-  min-height: 48px;
-  padding: 10px 8px;
-  border-bottom: 1px solid var(--border);
-}
 
 .admin-ledger-head {
   min-height: 32px;
@@ -2399,10 +1900,6 @@ select {
 
 .admin-ledger-row__status,
 .admin-ledger-row__date,
-.admin-ledger-row__details {
-  color: var(--muted);
-  font-size: 0.875rem;
-}
 
 .admin-ledger-row__status--blocked {
   color: var(--danger);
@@ -2414,40 +1911,12 @@ select {
   gap: 8px;
 }
 
-.admin-ledger-row__details {
-  min-width: 0;
-  overflow-wrap: anywhere;
-}
 
-.skeleton-row > span {
-  display: block;
-  height: 12px;
-  border-radius: 6px;
-  background: var(--surface-alt);
-}
 
-.skeleton-row > span:nth-child(2) {
-  width: 60%;
-}
 
-.skeleton-row > span:nth-child(3) {
-  width: 80%;
-}
 
 .admin-ledger-empty,
-.admin-ledger-error {
-  display: flex;
-  align-items: center;
-  justify-content: space-between;
-  gap: 12px;
-  padding: 16px 8px;
-  color: var(--muted);
-  border-bottom: 1px solid var(--border);
-}
 
-.admin-ledger-error {
-  color: var(--danger);
-}
 
 .admin-ledger-pager {
   display: flex;
@@ -2458,15 +1927,16 @@ select {
 }
 
 @media (max-width: 900px) {
-  .admin-ledger-canvas {
+
+.admin-ledger-canvas {
     grid-template-columns: 1fr;
   }
 
-  .admin-ledger-summary {
+.admin-ledger-summary {
     grid-template-columns: 1fr 1fr;
   }
 
-  .admin-ledger-summary__cell--period {
+.admin-ledger-summary__cell--period {
     grid-column: 1 / -1;
     border-right: 0;
     border-bottom: 1px solid var(--border);
@@ -2474,52 +1944,46 @@ select {
 }
 
 @media (max-width: 560px) {
-  .admin-ledger-summary {
+
+.admin-ledger-summary {
     grid-template-columns: 1fr;
   }
 
-  .admin-ledger-summary__cell {
+.admin-ledger-summary__cell {
     border-right: 0;
     border-bottom: 1px solid var(--border);
   }
 
-  .admin-ledger-summary__cell:last-child {
+.admin-ledger-summary__cell:last-child {
     border-bottom: 0;
   }
 
-  .confirm-bar {
+.confirm-bar {
     height: 112px;
     grid-template-columns: 1fr 1fr;
     align-content: center;
     padding: 10px 12px;
   }
 
-  .confirm-bar__label {
+.confirm-bar__label {
     grid-column: 1 / -1;
     white-space: normal;
   }
 
-  .confirm-bar__reason {
+.confirm-bar__reason {
     grid-column: 1 / -1;
   }
 
-  .admin-ledger-head {
+.admin-ledger-head {
     display: none;
   }
 
   .admin-ledger-row,
   .admin-ledger-row--audit,
-  .skeleton-row {
-    grid-template-columns: minmax(0, 1fr);
-    gap: 4px;
-  }
 
   .admin-ledger-empty,
-  .admin-ledger-error {
-    flex-wrap: wrap;
-  }
 
-  .admin-ledger-sheet {
+.admin-ledger-sheet {
     padding: 20px 16px;
   }
 }
@@ -2617,21 +2081,22 @@ select {
 }
 
 @media (max-width: 900px) {
-  .journal-row {
+
+.journal-row {
     grid-template-columns: auto minmax(0, 1fr);
     gap: 4px 12px;
   }
 
   .journal-row__time,
-  .journal-row__actions {
+.journal-row__actions {
     grid-column: 2;
   }
 
-  .journal-row__actions {
+.journal-row__actions {
     flex-wrap: wrap;
   }
 
-  .settings-grid {
+.settings-grid {
     grid-template-columns: 1fr;
   }
 }
@@ -2646,55 +2111,57 @@ select {
 }
 
 @media (max-width: 900px) {
-  .profile-layout {
+
+.profile-layout {
     grid-template-columns: 1fr;
   }
 
-  .header__nav {
+.header__nav {
     display: none;
   }
 }
 
 @media (max-width: 520px) {
-  .header {
+
+.header {
     gap: 8px;
     padding: 12px 16px;
   }
 
-  .brand {
+.brand {
     white-space: nowrap;
   }
 
-  .header__side {
+.header__side {
     gap: 8px;
   }
 
-  .header__user {
+.header__user {
     display: none;
   }
 
-  .notification-bell {
+.notification-bell {
     gap: 4px;
     font-size: 0.8rem;
   }
 
-  .auth-card {
+.auth-card {
     padding: 24px 20px;
   }
 
   .panel,
-  .match-card {
+.match-card {
     padding: 20px 16px;
   }
 
   .match-board,
   .board-preview,
-  .clocks {
+.clocks {
     width: 100%;
   }
 
   .match-board,
-  .board-preview {
+.board-preview {
     border-width: 6px;
   }
 }
@@ -2704,295 +2171,78 @@ select {
   font-variant-numeric: tabular-nums;
 }
 
-.club-book {
-  display: grid;
-  gap: 16px;
-}
 
-.club-toc {
-  display: flex;
-  flex-wrap: wrap;
-  gap: 8px;
-  padding-bottom: 10px;
-  border-bottom: 1px solid var(--border);
-}
 
-.club-toc__item {
-  display: inline-flex;
-  align-items: center;
-  gap: 10px;
-  min-height: 44px;
-  padding: 8px 14px;
-  font: inherit;
-  color: var(--text);
-  background: transparent;
-  border: 1px solid transparent;
-  border-radius: 10px;
-  cursor: pointer;
-}
 
-.club-toc__item:hover {
-  border-color: var(--border);
-}
 
-.club-toc__item[aria-current='location'] {
-  background: var(--accent-soft);
-  border-color: var(--accent);
-}
 
-.club-toc__count {
-  font-weight: 700;
-  color: var(--text);
-}
 
-.club-section {
-  display: grid;
-  gap: 12px;
-  align-content: start;
-}
 
-.club-notes {
-  display: grid;
-  gap: 8px;
-}
 
-.club-note {
-  gap: 8px;
-}
 
 .club-note__head,
-.club-note__actions {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: baseline;
-  gap: 4px 12px;
-}
 
-.club-note__name {
-  font-weight: 600;
-  overflow-wrap: anywhere;
-}
 
 .club-note__kind,
-.club-note__when {
-  font-size: 0.85rem;
-  color: var(--text);
-}
 
-.club-note__when {
-  margin-left: auto;
-}
 
-.club-note__actions {
-  align-items: center;
-  gap: 8px;
-}
 
-.club-note__actions .button {
+.button {
   min-height: 44px;
 }
 
-.club-register {
-  display: grid;
-}
 
-.friend-entry {
-  padding: 10px 0;
-  border-bottom: 1px solid var(--border);
-}
 
-.friend-entry:first-child {
-  border-top: 1px solid var(--border);
-}
 
-.friend-entry__row {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: center;
-  gap: 6px 16px;
-  min-height: 44px;
-}
 
 .friend-entry__name,
-.friend-entry__name-text {
-  font: inherit;
-  font-weight: 600;
-  color: var(--text);
-}
 
-.friend-entry__name {
-  min-height: 44px;
-  padding: 6px 0;
-  text-align: left;
-  background: transparent;
-  border: 0;
-  cursor: pointer;
-}
 
-.friend-entry__name:hover {
-  color: var(--primary);
-  text-decoration: underline;
-}
 
-.friend-entry__name-text {
-  overflow-wrap: anywhere;
-}
 
-.friend-entry__presence {
-  display: inline-flex;
-  align-items: center;
-  gap: 6px;
-  font-size: 0.85rem;
-  color: var(--muted);
-}
 
-.friend-entry__dot {
-  width: 8px;
-  height: 8px;
-  background: var(--muted);
-  border-radius: 50%;
-}
 
-.friend-entry__presence--on .friend-entry__dot {
-  background: var(--success);
-}
 
-.friend-entry__presence--game {
-  color: var(--text);
-}
 
-.friend-entry__presence--game .friend-entry__dot {
-  background: var(--accent);
-}
 
 .friend-entry__kind,
-.friend-entry__when {
-  font-size: 0.85rem;
-  color: var(--muted);
-}
 
-.friend-entry__when {
-  margin-left: auto;
-  overflow-wrap: anywhere;
-}
 
-.friend-entry__actions {
-  display: flex;
-  flex-wrap: wrap;
-  gap: 8px;
-  margin-left: auto;
-  opacity: 0;
-  transition: opacity 150ms ease-out;
-}
 
 .friend-entry:hover .friend-entry__actions,
 .friend-entry:focus-within .friend-entry__actions,
-.friend-entry--plain .friend-entry__actions {
-  opacity: 1;
-}
 
-.friend-entry__actions .button {
+.button {
   min-height: 44px;
 }
 
-.friend-entry__detail {
-  display: grid;
-  gap: 8px;
-  padding: 4px 0 10px;
-}
 
-.friend-entry__detail-head {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: center;
-  gap: 8px 12px;
-}
 
-.friend-entry__detail-label {
-  font-size: 0.85rem;
-  color: var(--muted);
-}
 
-.friend-entry-game {
-  display: flex;
-  flex-wrap: wrap;
-  gap: 8px 16px;
-  padding: 6px 0;
-  font-size: 0.875rem;
-  border-top: 1px solid var(--border);
-}
 
 .friend-entry-game__date,
-.friend-entry-game__meta {
-  color: var(--muted);
-}
 
-.friend-entry-game__meta {
-  margin-left: auto;
-  font-size: 0.85rem;
-}
 
-.club-empty {
-  display: grid;
-  justify-items: start;
-  gap: 12px;
-  max-width: 60ch;
-  padding: 16px 0 24px;
-}
 
-.club-empty--inline {
-  padding: 0 0 12px;
-}
 
-.club-empty__title {
-  font-size: 1.15rem;
-}
 
-.club-empty__text {
-  color: var(--muted);
-}
 
 .club-search,
-.club-invite {
-  gap: 16px;
-}
 
 .club-search__head,
-.club-invite__head {
-  display: flex;
-  flex-wrap: wrap;
-  align-items: baseline;
-  justify-content: space-between;
-  gap: 8px 16px;
-}
 
 .club-search .button,
-.club-invite .button {
+.button {
   min-height: 44px;
 }
 
 @media (max-width: 640px) {
-  .club-toc {
-    flex-wrap: nowrap;
-    overflow-x: auto;
-  }
 
-  .club-toc__item {
-    flex: 0 0 auto;
-    white-space: nowrap;
-  }
+
 
   .club-note__when,
   .friend-entry__when,
-  .friend-entry-game__meta {
-    margin-left: 0;
-  }
 
-  .friend-entry__actions {
-    flex-basis: 100%;
-    margin-left: 0;
-    opacity: 1;
-  }
 }
 
 
@@ -3114,16 +2364,17 @@ select {
 }
 
 @media (max-width: 760px) {
-  .landing__header {
+
+.landing__header {
     padding-right: 0;
     flex-wrap: wrap;
   }
 
-  .landing__hero {
+.landing__hero {
     grid-template-columns: 1fr;
   }
 
-  .landing__visual {
+.landing__visual {
     display: none;
   }
 }
@@ -3328,7 +2579,8 @@ select {
 }
 
 @media (max-width: 920px) {
-  .game-layout {
+
+.game-layout {
     grid-template-columns: 1fr;
   }
 }
```

---

## Архив

- [2026-11](docs/archive/changes-2026-11.md)
- [2026-12-01…09](docs/archive/changes-2026-12-early.md)
