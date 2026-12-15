import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

export interface ArtifactStorageProvider {
  saveScreenshot(relativePath: string, buffer: Buffer): Promise<string>;
  getPublicUrl(relativePath: string): string;
}

export class LocalArtifactStorage implements ArtifactStorageProvider {
  private readonly baseDir: string;

  constructor(baseDir: string = env.ARTIFACT_STORAGE_ABS_DIR) {
    this.baseDir = baseDir;
  }

  async ensureBaseDir(): Promise<void> {
    await fs.mkdir(this.baseDir, { recursive: true });
  }

  async saveScreenshot(relativePath: string, buffer: Buffer): Promise<string> {
    const cleanRel = relativePath.replace(/^\/+/, '').replace(/\.\./g, '');
    const fullPath = path.join(this.baseDir, cleanRel);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, buffer);
    return cleanRel;
  }

  getPublicUrl(relativePath: string): string {
    const cleanRel = relativePath.replace(/^\/+/, '');
    return `/artifacts/${cleanRel}`;
  }
}

export const artifactStorage = new LocalArtifactStorage();
