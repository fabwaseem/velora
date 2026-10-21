import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import { Controller, Get, Param, Query } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';

/** Public catalog endpoints — no auth. */
@AllowAnonymous()
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('products')
  listProducts(@Query() query: Record<string, unknown>) {
    return this.catalog.listProducts(query);
  }

  @Get('products/:slug')
  getProduct(@Param('slug') slug: string) {
    return this.catalog.getProductBySlug(slug);
  }

  @Get('products/:slug/related')
  getRelated(@Param('slug') slug: string) {
    return this.catalog.getRelatedProducts(slug);
  }

  @Get('categories')
  listCategories() {
    return this.catalog.listCategories();
  }

  @Get('categories/:slug')
  getCategory(
    @Param('slug') slug: string,
    @Query() query: Record<string, unknown>,
  ) {
    return this.catalog.getCategoryWithProducts(slug, query);
  }

  @Get('collections')
  listCollections() {
    return this.catalog.listCollections();
  }

  @Get('collections/:slug')
  getCollection(
    @Param('slug') slug: string,
    @Query() query: Record<string, unknown>,
  ) {
    return this.catalog.getCollectionWithProducts(slug, query);
  }

  @Get('bestsellers')
  bestsellers() {
    return this.catalog.listBestsellers(8);
  }

  @Get('new-arrivals')
  newArrivals() {
    return this.catalog.listNewArrivals(8);
  }

  @Get('sale')
  sale(@Query() query: Record<string, unknown>) {
    return this.catalog.listSaleProducts(query);
  }

  @Get('search')
  search(@Query() query: Record<string, unknown>) {
    return this.catalog.searchProducts(query);
  }

  @Get('facets')
  facets() {
    return this.catalog.getFacets();
  }
}
