import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverDir = path.resolve(__dirname, '..');

async function main() {
  console.log('[memory-db] Запуск встроенной MongoDB (mongodb-memory-server)...');
  const mongod = await MongoMemoryServer.create({
    instance: { dbName: 'pharmacy_lr4' },
  });
  const uri = mongod.getUri('pharmacy_lr4');
  console.log(`[memory-db] MongoDB запущена: ${uri}`);

  const useWatch = process.env.NO_WATCH !== '1';
  const args = useWatch ? ['--watch', 'server.js'] : ['server.js'];
  const child = spawn(process.execPath, args, {
    cwd: serverDir,
    env: { ...process.env, MONGODB_URI: uri, AUTO_SEED: process.env.AUTO_SEED || 'true' },
    stdio: 'inherit',
  });

  const shutdown = async () => {
    try {
      child.kill();
    } catch {
      // ignore
    }
    try {
      await mongod.stop();
    } catch {
      // ignore
    }
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  child.on('exit', async (code) => {
    await mongod.stop();
    process.exit(code ?? 0);
  });
}

main().catch((error) => {
  console.error('[memory-db] Ошибка запуска:', error);
  process.exit(1);
});
