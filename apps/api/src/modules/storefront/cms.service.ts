import {
  BadRequestException,
  Injectable,
  NotFoundException,
  type OnModuleInit,
} from '@nestjs/common';
import { z } from 'zod';

import {
  ReorderHomeSectionsSchema,
  UpsertContentPageSchema,
  UpsertHomeSectionSchema,
  type ContentPageDto,
  type HomeSectionDto,
} from '@repo/contracts';

import { PrismaService } from '../../infra/prisma/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { CacheService } from '../../infra/redis/cache.service.js';
import { AuditService } from '../../infra/audit/audit.service.js';
import type { AdminActor } from '../admin/admin.service.js';
import {
  DEFAULT_CONTENT_PAGES,
  DEFAULT_HOME_SECTIONS,
} from './storefront.defaults.js';

function parseWith<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new BadRequestException(
      result.error.issues[0]?.message ?? 'Invalid input.',
    );
  }
  return result.data;
}

import {
  assertValidUpload,
  IMAGE_MIME_TYPES,
  type UploadedFileLike,
} from '../../common/upload.js';

export { assertValidUpload, IMAGE_MIME_TYPES, type UploadedFileLike };

/**
 * Storefront CMS: content pages, homepage sections and uploaded media.
 * Pages and sections are seeded from the pre-CMS site content on first use;
 * every write is audited and invalidates the `storefront:` cache prefix.
 */
@Injectable()
export class CmsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: CacheService,
    private readonly auditService: AuditService,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.ensureSeeded();
    } catch {
      /* lazy seeding also happens on first read */
    }
  }

  private seeded = false;

  async ensureSeeded(): Promise<void> {
    if (this.seeded) return;
    const [pages, sections] = await Promise.all([
      this.prisma.contentPage.count(),
      this.prisma.homeSection.count(),
    ]);
    if (pages === 0) {
      await this.prisma.contentPage.createMany({
        data: DEFAULT_CONTENT_PAGES.map((p) => ({
          slug: p.slug,
          title: p.title,
          body: p.body,
          seoDescription: p.seoDescription ?? null,
        })),
      });
    }
    if (sections === 0) {
      await this.prisma.homeSection.createMany({
        data: DEFAULT_HOME_SECTIONS.map((s, i) => ({
          type: s.type,
          config: s.config as Prisma.InputJsonValue,
          sortOrder: (i + 1) * 10,
        })),
      });
    }
    this.seeded = true;
  }

  private async invalidate(): Promise<void> {
    await this.cache.delByPrefix('storefront:').catch(() => undefined);
  }

  private async audit(
    actor: AdminActor,
    action: string,
    entity: string,
    entityId?: string,
    meta?: Record<string, unknown>,
  ): Promise<void> {
    await this.auditService.record({
      actorId: actor.id || undefined,
      actorEmail: actor.email,
      action,
      entity,
      entityId,
      meta,
      ip: actor.ip,
    });
  }

  /* ── Content pages ─────────────────────────────────────────────────── */

  private toPageDto(p: {
    id: string;
    slug: string;
    title: string;
    body: string;
    seoTitle: string | null;
    seoDescription: string | null;
    published: boolean;
    updatedAt: Date;
  }): ContentPageDto {
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      body: p.body,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      published: p.published,
      updatedAt: p.updatedAt.toISOString(),
    };
  }

  async listPages(publishedOnly = false): Promise<ContentPageDto[]> {
    await this.ensureSeeded();
    const rows = await this.prisma.contentPage.findMany({
      where: publishedOnly ? { published: true } : undefined,
      orderBy: { slug: 'asc' },
    });
    return rows.map((r) => this.toPageDto(r));
  }

  async getPage(
    slug: string,
    publishedOnly = false,
  ): Promise<ContentPageDto> {
    await this.ensureSeeded();
    const row = await this.prisma.contentPage.findUnique({
      where: { slug },
    });
    if (!row || (publishedOnly && !row.published)) {
      throw new NotFoundException('Page not found.');
    }
    return this.toPageDto(row);
  }

  async upsertPage(actor: AdminActor, body: unknown): Promise<ContentPageDto> {
    const input = parseWith(UpsertContentPageSchema, body);
    await this.ensureSeeded();
    const row = await this.prisma.contentPage.upsert({
      where: { slug: input.slug },
      create: {
        slug: input.slug,
        title: input.title,
        body: input.body,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        published: input.published,
      },
      update: {
        title: input.title,
        body: input.body,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        published: input.published,
      },
    });
    await this.audit(actor, 'admin.content-page.upsert', 'ContentPage', row.id, {
      slug: row.slug,
    });
    await this.invalidate();
    return this.toPageDto(row);
  }

  async deletePage(actor: AdminActor, slug: string): Promise<void> {
    const row = await this.prisma.contentPage.findUnique({ where: { slug } });
    if (!row) throw new NotFoundException('Page not found.');
    await this.prisma.contentPage.delete({ where: { slug } });
    await this.audit(actor, 'admin.content-page.delete', 'ContentPage', row.id, {
      slug,
    });
    await this.invalidate();
  }

  /* ── Homepage sections ─────────────────────────────────────────────── */

  private toSectionDto(s: {
    id: string;
    type: string;
    title: string | null;
    config: unknown;
    sortOrder: number;
    enabled: boolean;
    updatedAt: Date;
  }): HomeSectionDto {
    return {
      id: s.id,
      type: s.type,
      title: s.title,
      config:
        s.config && typeof s.config === 'object' && !Array.isArray(s.config)
          ? (s.config as Record<string, unknown>)
          : {},
      sortOrder: s.sortOrder,
      enabled: s.enabled,
      updatedAt: s.updatedAt.toISOString(),
    };
  }

  async listSections(enabledOnly = false): Promise<HomeSectionDto[]> {
    await this.ensureSeeded();
    const rows = await this.prisma.homeSection.findMany({
      where: enabledOnly ? { enabled: true } : undefined,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map((r) => this.toSectionDto(r));
  }

  async createSection(
    actor: AdminActor,
    body: unknown,
  ): Promise<HomeSectionDto> {
    const input = parseWith(UpsertHomeSectionSchema, body);
    await this.ensureSeeded();
    const max = await this.prisma.homeSection.aggregate({
      _max: { sortOrder: true },
    });
    const row = await this.prisma.homeSection.create({
      data: {
        type: input.type,
        title: input.title ?? null,
        config: input.config as Prisma.InputJsonValue,
        sortOrder: input.sortOrder ?? (max._max.sortOrder ?? 0) + 10,
        enabled: input.enabled,
      },
    });
    await this.audit(actor, 'admin.home-section.create', 'HomeSection', row.id, {
      type: row.type,
    });
    await this.invalidate();
    return this.toSectionDto(row);
  }

  async updateSection(
    actor: AdminActor,
    id: string,
    body: unknown,
  ): Promise<HomeSectionDto> {
    const input = parseWith(UpsertHomeSectionSchema, body);
    const existing = await this.prisma.homeSection.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Section not found.');
    const row = await this.prisma.homeSection.update({
      where: { id },
      data: {
        type: input.type,
        title: input.title ?? null,
        config: input.config as Prisma.InputJsonValue,
        ...(input.sortOrder !== undefined
          ? { sortOrder: input.sortOrder }
          : {}),
        enabled: input.enabled,
      },
    });
    await this.audit(actor, 'admin.home-section.update', 'HomeSection', id, {
      type: row.type,
    });
    await this.invalidate();
    return this.toSectionDto(row);
  }

  async deleteSection(actor: AdminActor, id: string): Promise<void> {
    const existing = await this.prisma.homeSection.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Section not found.');
    await this.prisma.homeSection.delete({ where: { id } });
    await this.audit(actor, 'admin.home-section.delete', 'HomeSection', id, {
      type: existing.type,
    });
    await this.invalidate();
  }

  async reorderSections(
    actor: AdminActor,
    body: unknown,
  ): Promise<HomeSectionDto[]> {
    const { ids } = parseWith(ReorderHomeSectionsSchema, body);
    await this.prisma.$transaction(
      ids.map((id, i) =>
        this.prisma.homeSection.update({
          where: { id },
          data: { sortOrder: (i + 1) * 10 },
        }),
      ),
    );
    await this.audit(actor, 'admin.home-section.reorder', 'HomeSection', undefined, {
      count: ids.length,
    });
    await this.invalidate();
    return this.listSections();
  }

  /* ── Media ─────────────────────────────────────────────────────────── */

  async saveMedia(actor: AdminActor, file: UploadedFileLike) {
    assertValidUpload(file, IMAGE_MIME_TYPES);
    const row = await this.prisma.mediaAsset.create({
      data: {
        name: file.originalname.slice(0, 200),
        mimeType: file.mimetype,
        sizeBytes: file.size,
        bytes: new Uint8Array(file.buffer),
      },
    });
    await this.audit(actor, 'admin.media.upload', 'MediaAsset', row.id, {
      name: row.name,
      sizeBytes: row.sizeBytes,
    });
    return {
      id: row.id,
      url: `/api/v1/media/${row.id}`,
      name: row.name,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listMedia() {
    const rows = await this.prisma.mediaAsset.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        name: true,
        mimeType: true,
        sizeBytes: true,
        createdAt: true,
      },
    });
    return rows.map((r) => ({
      id: r.id,
      url: `/api/v1/media/${r.id}`,
      name: r.name,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async getMedia(id: string) {
    const row = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Media not found.');
    return row;
  }

  async deleteMedia(actor: AdminActor, id: string): Promise<void> {
    const row = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Media not found.');
    await this.prisma.mediaAsset.delete({ where: { id } });
    await this.audit(actor, 'admin.media.delete', 'MediaAsset', id, {
      name: row.name,
    });
  }
}
