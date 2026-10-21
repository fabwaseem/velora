import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { ToggleWishlistSchema } from '@repo/contracts';
import { parseBody, requireUserId, type ShopRequest } from './auth.js';
import {
  WishlistService,
  type WishlistResponseDto,
} from './wishlist.service.js';

@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlist: WishlistService) {}

  @Get()
  getWishlist(@Req() req: ShopRequest): Promise<WishlistResponseDto> {
    return this.wishlist.getWishlist(requireUserId(req));
  }

  /** Idempotent: re-adding an existing product still returns 200. */
  @Post()
  @HttpCode(200)
  add(
    @Req() req: ShopRequest,
    @Body() body: unknown,
  ): Promise<WishlistResponseDto> {
    const input = parseBody(ToggleWishlistSchema, body);
    return this.wishlist.add(requireUserId(req), input.productSlug);
  }

  @Delete(':productSlug')
  remove(
    @Req() req: ShopRequest,
    @Param('productSlug') productSlug: string,
  ): Promise<WishlistResponseDto> {
    return this.wishlist.remove(requireUserId(req), productSlug);
  }
}
