import { Router } from 'express';
import mongoose from 'mongoose';
import Article from '../models/Article.js';
import { HttpError } from '../middleware/errorHandler.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const sortOrder = req.query.order === 'asc' ? 1 : -1;
    const filter = { isPublished: true };
    const [items, total] = await Promise.all([
      Article.find(filter)
        .sort({ publishedAt: sortOrder, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Article.countDocuments(filter),
    ]);
    res.json({ items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) });
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new HttpError(400, 'Некорректный идентификатор новости');
    }
    const item = await Article.findOne({ _id: req.params.id, isPublished: true });
    if (!item) throw new HttpError(404, 'Новость не найдена');
    res.json({ item });
  }),
);

export default router;
