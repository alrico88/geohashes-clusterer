export class Bucket {
  public start: number;
  public end: number;
  public tag: string;

  /**
   * Creates an instance of Bucket.
   * @param start Starting value for the bucket (inclusive)
   * @param end Ending value for the bucket (exclusive)
   */
  public constructor(start: number, end: number) {
    this.start = start;
    this.end = end;
    this.tag = `${start}-${end}`;
  }

  /**
   * Checks if a value falls within this bucket (`start <= n < end`).
   */
  public isInBucket(n: number): boolean {
    return n >= this.start && n < this.end;
  }
}
