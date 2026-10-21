import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service.js';

interface SessionRequest {
  session?: { user?: { id?: string } } | null;
  user?: { id?: string } | null;
}

/**
 * Resolves the caller's user id from the better-auth session attached to
 * the request by the thallesp integration (another worker). Throws 401
 * when there is no session.
 */
export function requireUserId(req: SessionRequest): string {
  const id = req.session?.user?.id ?? req.user?.id;
  if (!id) throw new UnauthorizedException('Authentication required');
  return id;
}

@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @AllowAnonymous()
  @Get('catalog/products/:slug/reviews')
  listForProduct(
    @Param('slug') slug: string,
    @Query() query: Record<string, unknown>,
  ) {
    return this.reviews.listForProduct(slug, query);
  }

  @Post('reviews')
  create(@Req() req: SessionRequest, @Body() body: unknown) {
    return this.reviews.createReview(requireUserId(req), body);
  }

  @Post('reviews/:id/helpful')
  helpful(@Req() req: SessionRequest, @Param('id') id: string) {
    return this.reviews.markHelpful(requireUserId(req), id);
  }

  @Get('account/reviews')
  mine(@Req() req: SessionRequest, @Query() query: Record<string, unknown>) {
    return this.reviews.listMine(requireUserId(req), query);
  }
}
