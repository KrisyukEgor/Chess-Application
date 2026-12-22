export type PendingAction = 'block' | 'unblock' | 'logout';

export type Pending = {
  id: string;
  username: string;
  action: PendingAction;
};
