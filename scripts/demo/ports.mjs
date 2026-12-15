// Picks a port that no other program is using. Nothing is ever stopped to free one.
import { connect, createServer } from 'node:net';

const answers = (host, port) =>
  new Promise((resolve) => {
    const socket = connect({ host, port });
    const done = (result) => {
      socket.destroy();
      resolve(result);
    };
    socket.once('connect', () => done(true)).once('error', () => done(false)).setTimeout(500, () => done(false));
  });

const canListen = (port, host) =>
  new Promise((resolve) => {
    const server = createServer().once('error', () => resolve(false));
    server.listen(port, host, () => server.close(() => resolve(true)));
  });

async function free(port) {
  // Windows lets two programs share a port number on different addresses, so ask first, then try.
  if ((await answers('127.0.0.1', port)) || (await answers('::1', port))) return false;
  return (await canListen(port, '0.0.0.0')) && canListen(port);
}

export async function choosePort(preferred, avoid = []) {
  for (let port = preferred; port < preferred + 200 && port < 65536; port++) {
    if (!avoid.includes(port) && (await free(port))) return port;
  }
  throw new Error(`No free port found from ${preferred}.`);
}
