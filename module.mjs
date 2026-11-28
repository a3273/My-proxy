import { appRoot } from '@prisma/composer';
import service from './service.mjs';

// EasyProxy on Prisma Compute. One service: the aiohttp HLS proxy server,
// started by the Node launcher in the build output, which spawns the Python
// app on the port the platform reserves.
export default appRoot('my-proxy', ({ provision }) => {
  provision(service);
});
