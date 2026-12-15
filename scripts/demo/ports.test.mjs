import { createServer } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { choosePort } from './ports.mjs';

const open = [];
const occupy = (port, host) =>
  new Promise((resolve, reject) => {
    const server = createServer().once('error', reject).listen(port, host, () => resolve(server.address().port));
    open.push(server);
  });
afterEach(() => Promise.all(open.splice(0).map((server) => new Promise((done) => server.close(done)))));

describe('choosing a port without disturbing anybody', () => {
  it('takes the preferred port when it is free', async () => {
    const port = await occupy(0, '127.0.0.1');
    await Promise.all(open.splice(0).map((server) => new Promise((done) => server.close(done))));
    expect(await choosePort(port)).toBe(port);
  });

  it('steps past a port another program holds, on any address', async () => {
    for (const host of ['127.0.0.1', '0.0.0.0', undefined]) {
      const taken = await occupy(0, host);
      const chosen = await choosePort(taken);
      expect(chosen, String(host)).toBeGreaterThan(taken);
    }
  });

  it('does not hand out a port it has already promised', async () => {
    const taken = await occupy(0, '127.0.0.1');
    const first = await choosePort(taken);
    expect(await choosePort(taken, [first])).toBeGreaterThan(first);
  });
});
