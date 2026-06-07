import { S3Client, GetObjectCommand, PutObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import dotenv from 'dotenv';

dotenv.config();

export interface SaveContentOptions {
  roomId: string;
  content: string;
  version: number;
}

export interface LoadContentResult {
  content: string;
  version: number;
  updatedAt: number;
}

export class ContentRepository {
  private s3: S3Client;
  private bucketName: string;
  private region: string;

  constructor() {
    this.region = process.env.AWS_REGION || 'us-east-1';
    this.bucketName = process.env.S3_BUCKET_NAME || 'ai-whiteboard-dev';

    this.s3 = new S3Client({
      region: this.region,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      },
    });
  }

  async saveContent({ roomId, content, version }: SaveContentOptions): Promise<{ s3Key: string; version: number }> {
    const timestamp = Date.now();
    const key = `whiteboards/${roomId}/${version}.json`;

    const upload = new Upload({
      client: this.s3,
      params: {
        Bucket: this.bucketName,
        Key: key,
        Body: JSON.stringify({
          content,
          version,
          updatedAt: timestamp,
        }),
        ContentType: 'application/json',
      },
    });

    await upload.done();

    return { s3Key: key, version };
  }

  async saveDelta(roomId: string, delta: any): Promise<string> {
    const timestamp = Date.now();
    const key = `whiteboards/${roomId}/delta/${timestamp}.json`;

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: JSON.stringify(delta),
      ContentType: 'application/json',
    });

    await this.s3.send(command);
    return key;
  }

  async loadContent(roomId: string): Promise<LoadContentResult | null> {
    try {
      const listCommand = new ListObjectsV2Command({
        Bucket: this.bucketName,
        Prefix: `whiteboards/${roomId}/`,
        MaxKeys: 100,
      });

      const listResponse = await this.s3.send(listCommand);

      if (!listResponse.Contents || listResponse.Contents.length === 0) {
        return null;
      }

      const versionFiles = listResponse.Contents
        .filter((obj) => obj.Key && obj.Key.match(/\/\d+\.json$/))
        .sort((a, b) => {
          const aVersion = parseInt(a.Key!.split('/').pop()!.replace('.json', ''), 10);
          const bVersion = parseInt(b.Key!.split('/').pop()!.replace('.json', ''), 10);
          return bVersion - aVersion;
        });

      if (versionFiles.length === 0) {
        return null;
      }

      const latestKey = versionFiles[0].Key!;

      const getCommand = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: latestKey,
      });

      const response = await this.s3.send(getCommand);

      if (!response.Body) {
        return null;
      }

      const bodyContents = await response.Body.transformToString();
      const data = JSON.parse(bodyContents);

      return {
        content: data.content,
        version: data.version,
        updatedAt: data.updatedAt,
      };
    } catch (error) {
      console.error('Error loading content from S3:', error);
      return null;
    }
  }

  async exportImage(roomId: string, imageData: string, format: 'png' | 'pdf'): Promise<string> {
    const timestamp = Date.now();
    const key = `whiteboards/${roomId}/export/${timestamp}.${format}`;

    const base64Data = imageData.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      Body: buffer,
      ContentType: format === 'png' ? 'image/png' : 'application/pdf',
      ContentEncoding: 'base64',
    });

    await this.s3.send(command);

    return `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${key}`;
  }

  async listVersions(roomId: string): Promise<{ version: number; updatedAt: number; s3Key: string }[]> {
    try {
      const listCommand = new ListObjectsV2Command({
        Bucket: this.bucketName,
        Prefix: `whiteboards/${roomId}/`,
      });

      const listResponse = await this.s3.send(listCommand);

      if (!listResponse.Contents) {
        return [];
      }

      return listResponse.Contents
        .filter((obj) => obj.Key && obj.Key.match(/\/\d+\.json$/))
        .map((obj) => ({
          version: parseInt(obj.Key!.split('/').pop()!.replace('.json', ''), 10),
          updatedAt: obj.LastModified?.getTime() || 0,
          s3Key: obj.Key!,
        }))
        .sort((a, b) => b.version - a.version);
    } catch (error) {
      console.error('Error listing versions:', error);
      return [];
    }
  }
}
