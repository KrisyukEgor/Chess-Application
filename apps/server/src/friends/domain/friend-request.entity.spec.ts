import { FriendRequest } from './friend-request.entity';

describe('FriendRequest', () => {
  it('Запрещает заявку самому себе', () => {
    expect(() => FriendRequest.create('r1', 'u1', 'u1')).toThrow();
  });

  it('Принимает и отклоняет только адресат', () => {
    const request = FriendRequest.create('r1', 'u1', 'u2');

    expect(() => request.accept('u1')).toThrow();
    request.accept('u2');
    expect(request.status).toBe('accepted');
    expect(request.respondedAt).toBeInstanceOf(Date);
    expect(() => request.decline('u2')).toThrow();
  });

  it('Отменяет только заявитель', () => {
    const request = FriendRequest.create('r1', 'u1', 'u2');

    expect(() => request.cancel('u2')).toThrow();
    request.cancel('u1');
    expect(request.status).toBe('cancelled');
  });
});
