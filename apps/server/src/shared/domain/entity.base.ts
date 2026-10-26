export abstract class Entity<T, ID = string> {
  protected readonly _id: ID;
  protected readonly props: T;

  constructor(id: ID, props: T) {
    this._id = id;
    this.props = props;
  }

  get id(): ID {
    return this._id;
  }

  public equals(object?: Entity<T, ID>): boolean {
    if (object === null || object === undefined) {
      return false;
    }

    if (this === object) {
      return true;
    }

    if (!(object instanceof Entity)) {
      return false;
    }

    return this._id === object._id;
  }
}
