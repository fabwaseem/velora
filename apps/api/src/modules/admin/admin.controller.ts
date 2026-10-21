import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import {
  CurrentUser,
  Roles,
  RolesGuard,
  type SessionUser,
} from '../../common/index.js';
import { AdminService, type AdminActor } from './admin.service.js';

/**
 * Admin API. Every route requires an ADMIN session: the global Better Auth
 * guard enforces that a session exists, and RolesGuard (fed by the
 * class-level @Roles('ADMIN')) rejects any other role with 403 — a
 * CUSTOMER token never reaches a handler.
 */
@Controller('admin')
@Roles('ADMIN')
@UseGuards(RolesGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  private actor(user: SessionUser | null, req: Request): AdminActor {
    return {
      id: user?.id ?? '',
      email: user?.email ?? undefined,
      ip: req.ip,
    };
  }

  /* ── Dashboard & reports ──────────────────────────────────────────── */

  @Get('stats')
  stats() {
    return this.admin.getStats();
  }

  @Get('reports/revenue')
  revenueReport(@Query('days') days?: string) {
    return this.admin.getRevenueReport(days);
  }

  @Get('reports/top-products')
  topProducts(@Query('limit') limit?: string) {
    return this.admin.getTopProducts(limit);
  }

  @Get('audit-log')
  auditLog(@Query() query: Record<string, unknown>) {
    return this.admin.listAuditLog(query);
  }

  /* ── Products ─────────────────────────────────────────────────────── */

  @Get('products')
  listProducts(@Query() query: Record<string, unknown>) {
    return this.admin.listProductsAdmin(query);
  }

  @Get('products/:id')
  getProduct(@Param('id') id: string) {
    return this.admin.getProductAdmin(id);
  }

  @Post('products')
  createProduct(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.admin.createProduct(this.actor(user, req), body);
  }

  @Patch('products/:id')
  updateProduct(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.updateProduct(this.actor(user, req), id, body);
  }

  @Delete('products/:id')
  deleteProduct(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Query('permanent') permanent?: string,
  ) {
    return this.admin.deleteProduct(
      this.actor(user, req),
      id,
      permanent === 'true',
    );
  }

  @Post('products/:id/images')
  addImage(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.addProductImage(this.actor(user, req), id, body);
  }

  @Delete('products/:id/images/:imageId')
  deleteImage(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Param('imageId') imageId: string,
  ) {
    return this.admin.deleteProductImage(this.actor(user, req), id, imageId);
  }

  @Post('products/:id/variants')
  addVariant(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.addVariant(this.actor(user, req), id, body);
  }

  @Patch('products/:id/variants/:variantId')
  updateVariant(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Param('variantId') variantId: string,
    @Body() body: unknown,
  ) {
    return this.admin.updateVariant(
      this.actor(user, req),
      id,
      variantId,
      body,
    );
  }

  @Delete('products/:id/variants/:variantId')
  deleteVariant(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Param('variantId') variantId: string,
  ) {
    return this.admin.deleteVariant(this.actor(user, req), id, variantId);
  }

  /* ── Categories / collections / brands ────────────────────────────── */

  @Get('categories')
  listCategories() {
    return this.admin.listCategoriesAdmin();
  }

  @Post('categories')
  createCategory(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.admin.createCategory(this.actor(user, req), body);
  }

  @Patch('categories/:id')
  updateCategory(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.updateCategory(this.actor(user, req), id, body);
  }

  @Delete('categories/:id')
  deleteCategory(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.admin.deleteCategory(this.actor(user, req), id);
  }

  @Get('collections')
  listCollections() {
    return this.admin.listCollectionsAdmin();
  }

  @Post('collections')
  createCollection(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.admin.createCollection(this.actor(user, req), body);
  }

  @Patch('collections/:id')
  updateCollection(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.updateCollection(this.actor(user, req), id, body);
  }

  @Delete('collections/:id')
  deleteCollection(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.admin.deleteCollection(this.actor(user, req), id);
  }

  @Get('brands')
  listBrands() {
    return this.admin.listBrandsAdmin();
  }

  @Post('brands')
  createBrand(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.admin.createBrand(this.actor(user, req), body);
  }

  @Patch('brands/:id')
  updateBrand(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.updateBrand(this.actor(user, req), id, body);
  }

  @Delete('brands/:id')
  deleteBrand(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.admin.deleteBrand(this.actor(user, req), id);
  }

  /* ── Inventory ────────────────────────────────────────────────────── */

  @Post('inventory/adjust')
  adjustInventory(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.admin.adjustInventory(this.actor(user, req), body);
  }

  @Get('inventory/low-stock')
  lowStock(@Query() query: Record<string, unknown>) {
    return this.admin.listLowStock(query);
  }

  /* ── Orders ───────────────────────────────────────────────────────── */

  @Get('orders')
  listOrders(@Query() query: Record<string, unknown>) {
    return this.admin.listOrdersAdmin(query);
  }

  @Get('orders/:orderNumber')
  getOrder(@Param('orderNumber') orderNumber: string) {
    return this.admin.getOrderAdmin(orderNumber);
  }

  @Post('orders/:orderNumber/transition')
  transitionOrder(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
    @Body() body: unknown,
  ) {
    return this.admin.transitionOrder(this.actor(user, req), orderNumber, body);
  }

  /* ── Shipping methods ────────────────────────────────────────────── */

  @Get('shipping-methods')
  shippingMethods() {
    return this.admin.listShippingMethodsAdmin();
  }

  @Post('shipping-methods')
  createShippingMethod(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.admin.createShippingMethod(this.actor(user, req), body);
  }

  @Patch('shipping-methods/:id')
  updateShippingMethod(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.updateShippingMethod(this.actor(user, req), id, body);
  }

  @Delete('shipping-methods/:id')
  deleteShippingMethod(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.admin.deleteShippingMethod(this.actor(user, req), id);
  }

  /* ── Bank-transfer payment review ────────────────────────────────── */

  @Post('orders/:orderNumber/payment/approve')
  approvePayment(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
    @Body() body: unknown,
  ) {
    return this.admin.reviewBankPayment(
      this.actor(user, req),
      orderNumber,
      true,
      body,
    );
  }

  @Post('orders/:orderNumber/payment/reject')
  rejectPayment(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
    @Body() body: unknown,
  ) {
    return this.admin.reviewBankPayment(
      this.actor(user, req),
      orderNumber,
      false,
      body,
    );
  }

  /** Payment proof download — admins only, never public. */
  @Get('orders/:orderNumber/payment-proof')
  async orderProof(
    @Param('orderNumber') orderNumber: string,
    @Res() res: Response,
  ) {
    const proof = await this.admin.getOrderProof(orderNumber);
    res.setHeader('Content-Type', proof.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${proof.fileName.replace(/"/g, '')}"`,
    );
    res.send(Buffer.from(proof.bytes));
  }

  @Post('orders/:orderNumber/complete-return')
  completeReturn(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
  ) {
    return this.admin.completeReturn(this.actor(user, req), orderNumber);
  }

  @Post('orders/:orderNumber/refund')
  refundOrder(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('orderNumber') orderNumber: string,
    @Body() body: unknown,
  ) {
    return this.admin.refundOrder(this.actor(user, req), orderNumber, body);
  }

  /* ── Customers ────────────────────────────────────────────────────── */

  @Get('customers')
  listCustomers(@Query() query: Record<string, unknown>) {
    return this.admin.listCustomers(query);
  }

  @Get('customers/:id')
  getCustomer(@Param('id') id: string) {
    return this.admin.getCustomer(id);
  }

  @Post('customers/:id/role')
  changeRole(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.changeCustomerRole(this.actor(user, req), id, body);
  }

  @Post('customers/:id/disable')
  disableCustomer(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.setCustomerDisabled(this.actor(user, req), id, body);
  }

  /* ── Promotions ───────────────────────────────────────────────────── */

  @Get('promotions')
  listPromotions(@Query() query: Record<string, unknown>) {
    return this.admin.listPromotions(query);
  }

  @Get('promotions/:id')
  getPromotion(@Param('id') id: string) {
    return this.admin.getPromotion(id);
  }

  @Post('promotions')
  createPromotion(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    return this.admin.createPromotion(this.actor(user, req), body);
  }

  @Patch('promotions/:id')
  updatePromotion(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.updatePromotion(this.actor(user, req), id, body);
  }

  @Delete('promotions/:id')
  deletePromotion(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.admin.deletePromotion(this.actor(user, req), id);
  }

  @Post('promotions/:id/active')
  setPromotionActive(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.admin.setPromotionActive(this.actor(user, req), id, body);
  }

  /* ── Reviews moderation ───────────────────────────────────────────── */

  @Get('reviews')
  listReviews(@Query() query: Record<string, unknown>) {
    return this.admin.listReviewsAdmin(query);
  }

  @Post('reviews/:id/approve')
  approveReview(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.admin.approveReview(this.actor(user, req), id);
  }

  @Post('reviews/:id/reject')
  rejectReview(
    @CurrentUser() user: SessionUser | null,
    @Req() req: Request,
    @Param('id') id: string,
  ) {
    return this.admin.rejectReview(this.actor(user, req), id);
  }

  /* ── Return requests queue ────────────────────────────────────────── */

  @Get('returns')
  listReturns(@Query() query: Record<string, unknown>) {
    return this.admin.listReturns(query);
  }
}
