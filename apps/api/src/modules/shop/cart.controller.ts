import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  AddCartItemSchema,
  ApplyCouponSchema,
  MergeCartSchema,
  UpdateCartItemSchema,
} from '@repo/contracts';
import { parseBody, requireUserId, type ShopRequest } from './auth.js';
import { CartService, type ShopCartDto } from './cart.service.js';

@Controller('cart')
export class CartController {
  constructor(private readonly cart: CartService) {}

  @Get()
  getCart(@Req() req: ShopRequest): Promise<ShopCartDto> {
    return this.cart.getCart(requireUserId(req));
  }

  @Post('items')
  addItem(
    @Req() req: ShopRequest,
    @Body() body: unknown,
  ): Promise<ShopCartDto> {
    const input = parseBody(AddCartItemSchema, body);
    return this.cart.addItem(requireUserId(req), input);
  }

  @Patch('items/:itemId')
  updateItem(
    @Req() req: ShopRequest,
    @Param('itemId') itemId: string,
    @Body() body: unknown,
  ): Promise<ShopCartDto> {
    const input = parseBody(UpdateCartItemSchema, body);
    return this.cart.updateItem(requireUserId(req), itemId, input.qty);
  }

  @Delete('items/:itemId')
  removeItem(
    @Req() req: ShopRequest,
    @Param('itemId') itemId: string,
  ): Promise<ShopCartDto> {
    return this.cart.removeItem(requireUserId(req), itemId);
  }

  @Post('merge')
  merge(
    @Req() req: ShopRequest,
    @Body() body: unknown,
  ): Promise<ShopCartDto> {
    const input = parseBody(MergeCartSchema, body);
    return this.cart.mergeLines(requireUserId(req), input.lines);
  }

  @Post('coupon')
  applyCoupon(
    @Req() req: ShopRequest,
    @Body() body: unknown,
  ): Promise<ShopCartDto> {
    const input = parseBody(ApplyCouponSchema, body);
    return this.cart.applyCoupon(requireUserId(req), input.code);
  }

  @Delete('coupon')
  removeCoupon(@Req() req: ShopRequest): Promise<ShopCartDto> {
    return this.cart.removeCoupon(requireUserId(req));
  }
}
