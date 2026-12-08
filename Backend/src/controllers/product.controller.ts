import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/successResponse';
import * as productService from '../services/product.service';

export const getProducts = asyncHandler(async (req: Request, res: Response) => {
  const category = req.query.category as string | undefined;
  const featured =
    req.query.featured === 'true' ? true : req.query.featured === 'false' ? false : undefined;
  const products = await productService.listProducts({
    activeOnly: true,
    category,
    featured,
  });
  sendSuccess(res, products, 'Products fetched');
});

export const adminGetProducts = asyncHandler(async (_req: Request, res: Response) => {
  const products = await productService.listProducts({ activeOnly: false });
  sendSuccess(res, products, 'All products fetched');
});

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.createProduct(req.body);
  sendSuccess(res, product, 'Product created', 201);
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const product = await productService.updateProduct(req.params.id as string, req.body);
  sendSuccess(res, product, 'Product updated');
});
