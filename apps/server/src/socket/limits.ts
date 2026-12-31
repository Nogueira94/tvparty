/**
 * How much one device, one address and the whole server may do. A party shares one address, and so does a bar with
 * ten of them, so the limits by address are far above what people do and only stop programs.
 */
export interface Limits {
  rooms: number;                 // open at the same time, on the whole server
  connections: number;           // the same
  roomsPerAddress: number;
  connectionsPerAddress: number;
  wrongCodesPerAddress: number;  // at once; a third of them comes back every minute
  messagesPerSecond: number;     // from one device. A drawing sends 20
}

/** 150 full rooms took 320 MB, and the container has 512 MB: this many full rooms still fit. */
export const LIMITS: Limits = { rooms: 200, connections: 4_500, roomsPerAddress: 50, connectionsPerAddress: 500, wrongCodesPerAddress: 30, messagesPerSecond: 40 };

/** The largest message a phone sends is a piece of a drawing (Pad.tsx), of about 50 KB. */
export const MAX_MESSAGE_BYTES = 100_000;

/** Lets `size` through at once, and then `perMinute` more. */
export class Bucket {
  private left: number;
  private at = Date.now();

  constructor(private readonly size: number, private readonly perMinute: number) { this.left = size; }

  /** What is still allowed right now. */
  get rest(): number {
    const now = Date.now();
    this.left = Math.min(this.size, this.left + (Math.max(0, now - this.at) / 60_000) * this.perMinute);
    this.at = now;
    return this.left;
  }

  get full(): boolean { return this.rest >= this.size; }

  take(): boolean {
    if (this.rest < 1) return false;
    this.left--;
    return true;
  }
}

/** What is remembered about an address, and only while it matters. */
export interface Visitor { connections: number; wrongCodes: Bucket; newRooms: Bucket }

export class Visitors {
  private readonly known = new Map<string, Visitor>();

  constructor(private readonly limits: Limits) {}

  get(address: string): Visitor {
    let v = this.known.get(address);
    if (!v) {
      const { wrongCodesPerAddress: codes, roomsPerAddress: rooms } = this.limits;
      v = { connections: 0, wrongCodes: new Bucket(codes, codes / 3), newRooms: new Bucket(rooms * 2, rooms / 10) };
      this.known.set(address, v);
    }
    return v;
  }

  /** Forgets who left and has nothing to answer for. */
  tidy(): void {
    for (const [address, v] of this.known) if (!v.connections && v.wrongCodes.full && v.newRooms.full) this.known.delete(address);
  }

  get size(): number { return this.known.size; }
}

/** An IPv6 connection owns a whole block of addresses, so the block counts as one. */
export function sameHouse(address: string): string {
  const v4 = /(?:^|:)(\d+\.\d+\.\d+\.\d+)$/.exec(address)?.[1];
  if (v4) return v4;
  if (!address.includes(':')) return address;
  const [head = '', tail] = address.toLowerCase().split('%')[0]!.split('::'), left = head.split(':').filter(Boolean), right = tail?.split(':').filter(Boolean) ?? [];
  const zeros = tail === undefined ? [] : Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0');
  return `${[...left, ...zeros, ...right].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':')}::`;
}

/**
 * Who is on the other side. Behind a proxy every connection comes from the proxy, which writes the real address at
 * the end of X-Forwarded-For. Without one, anybody can write anything there, so it is only read when told to.
 */
export function addressOf(direct: string, forwarded: string | string[] | undefined, behindProxy: boolean): string {
  const last = behindProxy ? String(forwarded ?? '').split(',').at(-1)!.trim() : '';
  return sameHouse(last || direct);
}
