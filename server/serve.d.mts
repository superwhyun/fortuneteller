import type { Server } from 'node:http';
export interface LocalModel { id: string; name: string; url: string; needsKey?: boolean }
export function createApp(o: { dist: string; models?: LocalModel[]; hosts?: string[] }): Server;
