import { NextResponse } from 'next/server';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { getDb, recordAudit } from '@/db';
import { getCurrentUser } from '@/lib/auth';

export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== 'admin') {
    return new NextResponse('Forbidden', { status: 403 });
  }

  const tmpPath = path.join(os.tmpdir(), `vacation-home-backup-${randomUUID()}.db`);
  try {
    await getDb().$client.backup(tmpPath);
    const data = fs.readFileSync(tmpPath);
    recordAudit(user.id, user.name, 'Downloaded database backup');
    const date = new Date().toISOString().slice(0, 10);
    return new NextResponse(data, {
      headers: {
        'Content-Type': 'application/x-sqlite3',
        'Content-Disposition': `attachment; filename="vacation-home-backup-${date}.db"`,
        'Cache-Control': 'no-store',
      },
    });
  } finally {
    if (fs.existsSync(tmpPath)) {
      fs.unlinkSync(tmpPath);
    }
  }
}
