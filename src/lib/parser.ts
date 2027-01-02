class ParseError extends Error {
  constructor(key: string, expectedType: string, receivedValue: unknown) {
    const receivedType = receivedValue === null ? "null" : typeof receivedValue;
    super(
      `Validation failed at path "${key}": Expected type "${expectedType}", but received type "${receivedType}" with value: ${JSON.stringify(
        receivedValue,
      )}`,
    );
    this.name = "ParseError";
  }
}

export class ObjectParser {
  private data: object;

  constructor(data: unknown) {
    if (typeof data !== "object" || data === null) {
      throw new TypeError("ObjectParser must be initialized with an object.");
    }
    this.data = data;
  }

  private get(key: string) {
    return Object.hasOwn(this.data, key)
      ? (this.data as Record<string, unknown>)[key]
      : undefined;
  }

  getString(key: string) {
    const value = this.get(key);
    if (typeof value !== "string") throw new ParseError(key, "string", value);
    return value;
  }

  getOptionalString(key: string) {
    return this.get(key) == null ? undefined : this.getString(key);
  }

  getBoolean(key: string) {
    const value = this.get(key);
    if (typeof value !== "boolean") throw new ParseError(key, "boolean", value);
    return value;
  }

  getNumber(key: string) {
    const value = this.get(key);
    if (typeof value !== "number") throw new ParseError(key, "number", value);
    return value;
  }
}
